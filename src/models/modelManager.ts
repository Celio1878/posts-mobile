import { Directory, DownloadTask, File, Paths } from 'expo-file-system';
import {
  type DownloadProgressState,
  MODEL_TIERS,
  findArtifactByFilenameOrSha,
  getArtifactForTier,
  getArtifactsForTier,
  pickFallbackTier,
} from '@/models/catalog';
import { pickSingleFileSafely } from '@/models/filePicker';
import { computeFileSha256Streaming } from '@/models/streamingSha256';
import type {
  InstalledModelState,
  LocalPostHubDb,
  ModelTierId,
} from '@/storage/localDatabase';

const MODELS_DIR_NAME = 'posthub-models';

export const INITIAL_DOWNLOAD_STATE: DownloadProgressState = {
  activeTier: null,
  currentArtifactId: null,
  currentFilename: null,
  phase: 'idle',
  artifactBytesWritten: 0,
  artifactBytesTotal: 0,
  overallBytesWritten: 0,
  overallBytesTotal: 0,
  errorMessage: null,
};

export function getModelsDirectory(): Directory {
  const dir = new Directory(Paths.document, MODELS_DIR_NAME);
  if (!dir.exists) {
    dir.create({ intermediates: true, idempotent: true });
  }
  return dir;
}

export function getAvailableStorageBytes(): number {
  return Paths.availableDiskSpace ?? 0;
}

export class ModelManager {
  private readonly db: LocalPostHubDb;
  private activeTask: DownloadTask | null = null;
  private cancelled = false;
  private onUnloadLlm?: () => Promise<void> | void;

  constructor(db: LocalPostHubDb) {
    this.db = db;
  }

  registerUnloadHook(fn: () => Promise<void> | void): void {
    this.onUnloadLlm = fn;
  }

  listInstalled(): InstalledModelState[] {
    const rows = this.db.listInstalledModels();
    const valid: InstalledModelState[] = [];
    for (const row of rows) {
      try {
        const f = new File(row.fileUri);
        if (f.exists) {
          valid.push(row);
        } else {
          this.db.removeInstalledModel(row.id);
        }
      } catch {
        this.db.removeInstalledModel(row.id);
      }
    }
    return valid;
  }

  getActiveModel(): InstalledModelState | null {
    const installed = this.listInstalled().filter((m) => m.tier !== 'vision');
    if (installed.length === 0) return null;
    const settings = this.db.getAppSettings();
    if (settings.active_llm_id) {
      const exact = installed.find((m) => m.id === settings.active_llm_id);
      if (exact) return exact;
    }
    return installed.find((m) => m.tier === settings.active_tier) ?? installed[0] ?? null;
  }

  getInstalledVisionPair(): { modelUri: string; mmprojUri: string } | null {
    const installed = this.listInstalled();
    const vlm = installed.find((m) => m.id === 'vision-smolvlm2-500m-q8_0');
    const mmproj = installed.find((m) => m.id === 'mmproj-smolvlm2-500m-q8_0');
    if (!vlm || !mmproj) return null;
    return { modelUri: vlm.fileUri, mmprojUri: mmproj.fileUri };
  }

  async downloadTier(
    tier: ModelTierId,
    onProgress: (state: DownloadProgressState) => void
  ): Promise<InstalledModelState[]> {
    const specs = getArtifactsForTier(tier);
    const tierDef = MODEL_TIERS[tier];
    const installed = this.listInstalled();
    const installedMap = new Map(installed.map((m) => [m.id, m]));

    if (specs.every((s) => installedMap.has(s.id))) {
      if (tier !== 'vision') {
        this.db.updateAppSettings({ active_tier: tier, active_llm_id: tierDef.llmId });
      }
      onProgress(INITIAL_DOWNLOAD_STATE);
      return installed;
    }

    const freeBytes = getAvailableStorageBytes();
    if (freeBytes > 0 && freeBytes < Math.round(tierDef.totalBytes * 1.15)) {
      throw new Error(
        `Insufficient free storage: need ~${Math.ceil((tierDef.totalBytes * 1.15) / (1024 * 1024))} MB, have ${Math.floor(freeBytes / (1024 * 1024))} MB`
      );
    }

    this.cancelled = false;
    const dir = getModelsDirectory();
    let completedBytes = 0;

    for (const spec of specs) {
      if (installedMap.has(spec.id)) {
        completedBytes += spec.sizeBytes;
        continue;
      }

      const partFile = new File(dir, `${spec.filename}.part`);
      if (partFile.exists) partFile.delete();
      const destFile = new File(dir, spec.filename);
      if (destFile.exists) {
        const existingHash = await computeFileSha256Streaming(destFile);
        if (existingHash.toLowerCase() === spec.sha256.toLowerCase()) {
          this.persistSpec(spec.id, tier, spec.filename, destFile, existingHash, spec.sizeBytes);
          completedBytes += spec.sizeBytes;
          continue;
        }
        destFile.delete();
      }

      const baseCompleted = completedBytes;
      const task = new DownloadTask(spec.url, partFile, {
        onProgress: (ev) => {
          onProgress({
            activeTier: tier,
            currentArtifactId: spec.id,
            currentFilename: spec.filename,
            phase: 'downloading',
            artifactBytesWritten: ev.bytesWritten,
            artifactBytesTotal: ev.totalBytes > 0 ? ev.totalBytes : spec.sizeBytes,
            overallBytesWritten: baseCompleted + ev.bytesWritten,
            overallBytesTotal: tierDef.totalBytes,
            errorMessage: null,
          });
        },
      });
      this.activeTask = task;

      let downloaded: File | null = null;
      try {
        downloaded = await task.downloadAsync();
      } finally {
        if (this.activeTask === task) this.activeTask = null;
        try {
          task.release();
        } catch {
          // Ignore cleanup errors.
        }
      }

      if (!downloaded || this.cancelled) {
        if (partFile.exists) partFile.delete();
        onProgress(INITIAL_DOWNLOAD_STATE);
        return this.listInstalled();
      }

      onProgress({
        activeTier: tier,
        currentArtifactId: spec.id,
        currentFilename: spec.filename,
        phase: 'verifying',
        artifactBytesWritten: spec.sizeBytes,
        artifactBytesTotal: spec.sizeBytes,
        overallBytesWritten: baseCompleted + spec.sizeBytes,
        overallBytesTotal: tierDef.totalBytes,
        errorMessage: null,
      });
      await new Promise((resolve) => setTimeout(resolve, 0));

      const actualHash = await computeFileSha256Streaming(downloaded);
      if (actualHash.toLowerCase() !== spec.sha256.toLowerCase()) {
        if (downloaded.exists) downloaded.delete();
        throw new Error(`SHA-256 verification failed for ${spec.filename}`);
      }

      if (destFile.exists) destFile.delete();
      await downloaded.move(destFile, { overwrite: true });
      this.persistSpec(spec.id, tier, spec.filename, destFile, actualHash, spec.sizeBytes);
      completedBytes += spec.sizeBytes;
    }

    if (tier !== 'vision') {
      this.db.updateAppSettings({ active_tier: tier, active_llm_id: tierDef.llmId });
    }
    onProgress(INITIAL_DOWNLOAD_STATE);
    return this.listInstalled();
  }

  cancelDownload(): void {
    this.cancelled = true;
    this.activeTask?.cancel();
    this.activeTask = null;
  }

  async importLocalModel(): Promise<InstalledModelState | null> {
    const sourceFile = await pickSingleFileSafely();
    if (!sourceFile) return null;
    const actualHash = await computeFileSha256Streaming(sourceFile);
    const matched = findArtifactByFilenameOrSha(sourceFile.name, actualHash);
    if (!matched) {
      throw new Error(
        `Unrecognized model file "${sourceFile.name}". Select a pinned Qwen2.5/Qwen3/SmolVLM2 GGUF file.`
      );
    }
    if (actualHash.toLowerCase() !== matched.sha256.toLowerCase()) {
      throw new Error(`Model checksum mismatch for ${sourceFile.name}`);
    }

    const dir = getModelsDirectory();
    const dest = new File(dir, matched.filename);
    if (dest.exists) dest.delete();
    await sourceFile.copy(dest, { overwrite: true });
    const record = this.persistSpec(
      matched.id,
      matched.tier,
      matched.filename,
      dest,
      actualHash,
      matched.sizeBytes
    );
    if (matched.tier !== 'vision') {
      this.db.updateAppSettings({ active_tier: matched.tier, active_llm_id: matched.id });
    }
    return record;
  }

  async activateTier(tier: ModelTierId): Promise<void> {
    if (tier === 'vision') return;
    const spec = getArtifactForTier(tier);
    const installed = this.listInstalled().find((m) => m.id === spec.id);
    if (!installed) {
      throw new Error(`Download the ${tier} model before activating it.`);
    }
    await this.onUnloadLlm?.();
    this.db.updateAppSettings({ active_tier: tier, active_llm_id: spec.id });
  }

  async deleteTier(tier: ModelTierId): Promise<void> {
    const specs = getArtifactsForTier(tier);
    const installed = this.listInstalled();
    const curr = this.db.getAppSettings();
    if (tier !== 'vision' && (curr.active_tier === tier || specs.some((s) => s.id === curr.active_llm_id))) {
      await this.onUnloadLlm?.();
    }
    for (const spec of specs) {
      const rec = installed.find((m) => m.id === spec.id);
      if (rec) {
        try {
          const f = new File(rec.fileUri);
          if (f.exists) f.delete();
        } catch {
          // Ignore already deleted file.
        }
      }
      this.db.removeInstalledModel(spec.id);
    }
    if (tier !== 'vision') {
      const fallback = pickFallbackTier(this.listInstalled());
      this.db.updateAppSettings({
        active_tier: fallback?.tier ?? 'lite',
        active_llm_id: fallback?.llmId ?? null,
      });
    }
  }

  private persistSpec(
    id: string,
    tier: ModelTierId,
    filename: string,
    file: File,
    sha256Hex: string,
    fallbackSize: number
  ): InstalledModelState {
    const record: InstalledModelState = {
      id,
      tier,
      filename,
      fileUri: file.uri,
      sha256: sha256Hex,
      sizeBytes: file.size ?? fallbackSize,
      installedAt: new Date().toISOString(),
    };
    this.db.upsertInstalledModel(record);
    return record;
  }
}
