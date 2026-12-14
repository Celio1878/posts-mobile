import type {
  InstalledModelState,
  LocalAppSettings,
  ModelTierId,
  RuntimeMemoryMode,
} from '@/storage/localDatabase';

export const TEXT_TIER_ORDER: readonly ModelTierId[] = ['lite', 'balanced', 'pro', 'ultra'];
export const TIER_ORDER: readonly ModelTierId[] = ['lite', 'balanced', 'pro', 'ultra', 'vision'];

export interface ModelArtifactSpec {
  id: string;
  tier: ModelTierId;
  kind: 'llm' | 'vision' | 'mmproj';
  label: string;
  filename: string;
  repoId: string;
  revision: string;
  url: string;
  sha256: string;
  sizeBytes: number;
  license: 'Apache-2.0';
  pairedMmprojId?: string;
}

export interface DownloadProgressState {
  activeTier: ModelTierId | null;
  currentArtifactId: string | null;
  currentFilename: string | null;
  phase: 'idle' | 'downloading' | 'verifying' | 'paused' | 'error';
  artifactBytesWritten: number;
  artifactBytesTotal: number;
  overallBytesWritten: number;
  overallBytesTotal: number;
  errorMessage: string | null;
}

export interface ModelTierDefinition {
  id: ModelTierId;
  minRamGb: number;
  llmId: string;
  artifactIds: string[];
  totalBytes: number;
}

export const MODEL_ARTIFACTS: Record<string, ModelArtifactSpec> = {
  'llm-qwen2.5-0.5b-q4km': {
    id: 'llm-qwen2.5-0.5b-q4km',
    tier: 'lite',
    kind: 'llm',
    label: 'Qwen2.5 0.5B Instruct (Q4_K_M)',
    filename: 'qwen2.5-0.5b-instruct-q4_k_m.gguf',
    repoId: 'Qwen/Qwen2.5-0.5B-Instruct-GGUF',
    revision: '9217f5db79a29953eb74d5343926648285ec7e67',
    url: 'https://huggingface.co/Qwen/Qwen2.5-0.5B-Instruct-GGUF/resolve/9217f5db79a29953eb74d5343926648285ec7e67/qwen2.5-0.5b-instruct-q4_k_m.gguf',
    sha256: '74a4da8c9fdbcd15bd1f6d01d621410d31c6fc00986f5eb687824e7b93d7a9db',
    sizeBytes: 491400032,
    license: 'Apache-2.0',
  },
  'llm-qwen2.5-1.5b-q4km': {
    id: 'llm-qwen2.5-1.5b-q4km',
    tier: 'balanced',
    kind: 'llm',
    label: 'Qwen2.5 1.5B Instruct (Q4_K_M)',
    filename: 'qwen2.5-1.5b-instruct-q4_k_m.gguf',
    repoId: 'Qwen/Qwen2.5-1.5B-Instruct-GGUF',
    revision: '91cad51170dc346986eccefdc2dd33a9da36ead9',
    url: 'https://huggingface.co/Qwen/Qwen2.5-1.5B-Instruct-GGUF/resolve/91cad51170dc346986eccefdc2dd33a9da36ead9/qwen2.5-1.5b-instruct-q4_k_m.gguf',
    sha256: '6a1a2eb6d15622bf3c96857206351ba97e1af16c30d7a74ee38970e434e9407e',
    sizeBytes: 1117320736,
    license: 'Apache-2.0',
  },
  'llm-qwen3-1.7b-q8_0': {
    id: 'llm-qwen3-1.7b-q8_0',
    tier: 'pro',
    kind: 'llm',
    label: 'Qwen3 1.7B (Q8_0 High Precision)',
    filename: 'Qwen3-1.7B-Q8_0.gguf',
    repoId: 'Qwen/Qwen3-1.7B-GGUF',
    revision: '90862c4b9d2787eaed51d12237eafdfe7c5f6077',
    url: 'https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/90862c4b9d2787eaed51d12237eafdfe7c5f6077/Qwen3-1.7B-Q8_0.gguf',
    sha256: '061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a',
    sizeBytes: 1834426016,
    license: 'Apache-2.0',
  },
  'llm-qwen3-4b-q4km': {
    id: 'llm-qwen3-4b-q4km',
    tier: 'ultra',
    kind: 'llm',
    label: 'Qwen3 4B Flagship (Q4_K_M)',
    filename: 'Qwen3-4B-Q4_K_M.gguf',
    repoId: 'Qwen/Qwen3-4B-GGUF',
    revision: 'bc640142c66e1fdd12af0bd68f40445458f3869b',
    url: 'https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/bc640142c66e1fdd12af0bd68f40445458f3869b/Qwen3-4B-Q4_K_M.gguf',
    sha256: '7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5',
    sizeBytes: 2497280256,
    license: 'Apache-2.0',
  },
  'vision-smolvlm2-500m-q8_0': {
    id: 'vision-smolvlm2-500m-q8_0',
    tier: 'vision',
    kind: 'vision',
    label: 'SmolVLM2 500M Vision-to-Post (Q8_0)',
    filename: 'SmolVLM2-500M-Video-Instruct-Q8_0.gguf',
    repoId: 'ggml-org/SmolVLM2-500M-Video-Instruct-GGUF',
    revision: 'ccd7aae53bcb1997355c2f094959e72b3642ce17',
    url: 'https://huggingface.co/ggml-org/SmolVLM2-500M-Video-Instruct-GGUF/resolve/ccd7aae53bcb1997355c2f094959e72b3642ce17/SmolVLM2-500M-Video-Instruct-Q8_0.gguf',
    sha256: '6f67b8036b2469fcd71728702720c6b51aebd759b78137a8120733b4d66438bc',
    sizeBytes: 436808704,
    license: 'Apache-2.0',
    pairedMmprojId: 'mmproj-smolvlm2-500m-q8_0',
  },
  'mmproj-smolvlm2-500m-q8_0': {
    id: 'mmproj-smolvlm2-500m-q8_0',
    tier: 'vision',
    kind: 'mmproj',
    label: 'SmolVLM2 Vision Projector (mmproj Q8_0)',
    filename: 'mmproj-SmolVLM2-500M-Video-Instruct-Q8_0.gguf',
    repoId: 'ggml-org/SmolVLM2-500M-Video-Instruct-GGUF',
    revision: 'ccd7aae53bcb1997355c2f094959e72b3642ce17',
    url: 'https://huggingface.co/ggml-org/SmolVLM2-500M-Video-Instruct-GGUF/resolve/ccd7aae53bcb1997355c2f094959e72b3642ce17/mmproj-SmolVLM2-500M-Video-Instruct-Q8_0.gguf',
    sha256: '921dc7e259f308e5b027111fa185efcbf33db13f6e35749ddf7f5cdb60ef520b',
    sizeBytes: 108785184,
    license: 'Apache-2.0',
  },
};

export const MODEL_TIERS: Record<ModelTierId, ModelTierDefinition> = {
  lite: {
    id: 'lite',
    minRamGb: 3,
    llmId: 'llm-qwen2.5-0.5b-q4km',
    artifactIds: ['llm-qwen2.5-0.5b-q4km'],
    totalBytes: MODEL_ARTIFACTS['llm-qwen2.5-0.5b-q4km']!.sizeBytes,
  },
  balanced: {
    id: 'balanced',
    minRamGb: 5,
    llmId: 'llm-qwen2.5-1.5b-q4km',
    artifactIds: ['llm-qwen2.5-1.5b-q4km'],
    totalBytes: MODEL_ARTIFACTS['llm-qwen2.5-1.5b-q4km']!.sizeBytes,
  },
  pro: {
    id: 'pro',
    minRamGb: 8,
    llmId: 'llm-qwen3-1.7b-q8_0',
    artifactIds: ['llm-qwen3-1.7b-q8_0'],
    totalBytes: MODEL_ARTIFACTS['llm-qwen3-1.7b-q8_0']!.sizeBytes,
  },
  ultra: {
    id: 'ultra',
    minRamGb: 12,
    llmId: 'llm-qwen3-4b-q4km',
    artifactIds: ['llm-qwen3-4b-q4km'],
    totalBytes: MODEL_ARTIFACTS['llm-qwen3-4b-q4km']!.sizeBytes,
  },
  vision: {
    id: 'vision',
    minRamGb: 4,
    llmId: 'vision-smolvlm2-500m-q8_0',
    artifactIds: ['vision-smolvlm2-500m-q8_0', 'mmproj-smolvlm2-500m-q8_0'],
    totalBytes:
      MODEL_ARTIFACTS['vision-smolvlm2-500m-q8_0']!.sizeBytes +
      MODEL_ARTIFACTS['mmproj-smolvlm2-500m-q8_0']!.sizeBytes,
  },
};

export function getArtifactForTier(tier: ModelTierId): ModelArtifactSpec {
  const def = MODEL_TIERS[tier];
  return MODEL_ARTIFACTS[def.llmId]!;
}

export function getArtifactsForTier(tier: ModelTierId): ModelArtifactSpec[] {
  const def = MODEL_TIERS[tier];
  return def.artifactIds.map((id) => MODEL_ARTIFACTS[id]!);
}

export function findArtifactByFilenameOrSha(
  filename: string,
  sha256?: string
): ModelArtifactSpec | null {
  const normalizedSha = sha256?.trim().toLowerCase();
  const baseName = filename.trim().split('/').pop()?.toLowerCase() ?? '';
  for (const spec of Object.values(MODEL_ARTIFACTS)) {
    if (normalizedSha && spec.sha256.toLowerCase() === normalizedSha) {
      return spec;
    }
    if (baseName && spec.filename.toLowerCase() === baseName) {
      return spec;
    }
  }
  return null;
}

export function recommendTierForMemory(totalMemoryBytes: number | null): {
  tier: ModelTierId;
  memoryMode: RuntimeMemoryMode;
  recommendedThreads: number;
} {
  if (!totalMemoryBytes || totalMemoryBytes <= 0) {
    return { tier: 'lite', memoryMode: 'sequential', recommendedThreads: 4 };
  }
  const gb = totalMemoryBytes / (1024 * 1024 * 1024);
  if (gb < 4.5) {
    return { tier: 'lite', memoryMode: 'sequential', recommendedThreads: 4 };
  }
  if (gb < 7.5) {
    return { tier: 'balanced', memoryMode: 'resident', recommendedThreads: 4 };
  }
  if (gb < 13.5) {
    return { tier: 'pro', memoryMode: 'resident', recommendedThreads: 6 };
  }
  return { tier: 'ultra', memoryMode: 'resident', recommendedThreads: 6 };
}

export function formatBytesCompact(bytes: number): string {
  if (bytes >= 1024 * 1024 * 1024) {
    return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
  }
  if (bytes >= 1024 * 1024) {
    return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  }
  if (bytes >= 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }
  return `${bytes} B`;
}

export function getTierStatus(
  tier: ModelTierId,
  installedModels: readonly InstalledModelState[],
  settings: Pick<LocalAppSettings, 'active_tier' | 'active_llm_id'>
): 'active' | 'installed' | 'missing' {
  const required = getArtifactsForTier(tier);
  const installedIds = new Set(installedModels.map((m) => m.id));
  const allPresent = required.every((spec) => installedIds.has(spec.id));
  if (!allPresent) return 'missing';
  if (tier === 'vision') return 'active';
  const primary = getArtifactForTier(tier);
  const isActive =
    settings.active_tier === tier &&
    (!settings.active_llm_id || settings.active_llm_id === primary.id);
  return isActive ? 'active' : 'installed';
}

export function pickFallbackTier(
  remainingModels: readonly InstalledModelState[]
): { tier: ModelTierId; llmId: string | null } | null {
  const byId = new Map(remainingModels.map((m) => [m.id, m]));
  for (const tier of TEXT_TIER_ORDER) {
    const def = MODEL_TIERS[tier];
    if (byId.has(def.llmId)) {
      return { tier, llmId: def.llmId };
    }
  }
  const anyLlm = remainingModels.find((m) => m.tier !== 'vision') ?? null;
  if (!anyLlm) return null;
  return { tier: anyLlm.tier, llmId: anyLlm.id };
}
