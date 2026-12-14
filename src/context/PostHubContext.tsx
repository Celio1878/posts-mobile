import React, { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import * as Device from 'expo-device';
import { useQueryClient } from '@tanstack/react-query';
import {
  type DownloadProgressState,
  recommendTierForMemory,
} from '@/models/catalog';
import { INITIAL_DOWNLOAD_STATE, ModelManager } from '@/models/modelManager';
import { OnDeviceLlmEngine } from '@/engine/llmEngine';
import { OnDeviceVisionEngine } from '@/engine/visionEngine';
import {
  LocalPostHubDb,
  type InstalledModelState,
  type LocalAppSettings,
  type ModelTierId,
} from '@/storage/localDatabase';
import { openPostHubSqliteDriver } from '@/storage/sqliteDriver';
import {
  CredentialStore,
  getTokenAgeWarnings,
  type TokenAgeWarning,
} from '@/storage/credentialStore';
import { PublishOrchestrator } from '@/publishers/orchestrator';
import { configureLocalServices } from '@/services/api.service';
import { configureAiEngine } from '@/services/ai.service';

interface PostHubContextValue {
  db: LocalPostHubDb;
  credStore: CredentialStore;
  modelManager: ModelManager;
  llmEngine: OnDeviceLlmEngine;
  visionEngine: OnDeviceVisionEngine;
  orchestrator: PublishOrchestrator;
  hasVisionPack: boolean;
  installedModels: InstalledModelState[];
  appSettings: LocalAppSettings;
  downloadState: DownloadProgressState;
  recommendedTier: ReturnType<typeof recommendTierForMemory>;
  tokenWarnings: TokenAgeWarning[];
  isModelLoaded: boolean;
  refreshLocalState: () => Promise<void>;
  downloadModelTier: (tier: ModelTierId) => Promise<void>;
  cancelModelDownload: () => void;
  activateModelTier: (tier: ModelTierId) => Promise<void>;
  deleteModelTier: (tier: ModelTierId) => Promise<void>;
  importLocalModelFile: () => Promise<InstalledModelState | null>;
  updateAppSettings: (patch: Partial<LocalAppSettings>) => void;
}

const PostHubContext = createContext<PostHubContextValue | null>(null);

export function PostHubProvider({ children }: { children: React.ReactNode }) {
  const queryClient = useQueryClient();

  const singletonsRef = useRef<{
    db: LocalPostHubDb;
    credStore: CredentialStore;
    modelManager: ModelManager;
    llmEngine: OnDeviceLlmEngine;
    visionEngine: OnDeviceVisionEngine;
    orchestrator: PublishOrchestrator;
  } | null>(null);

  if (!singletonsRef.current) {
    const db = new LocalPostHubDb(openPostHubSqliteDriver());
    const credStore = new CredentialStore();
    const modelManager = new ModelManager(db);
    const llmEngine = new OnDeviceLlmEngine();
    const visionEngine = new OnDeviceVisionEngine();
    modelManager.registerUnloadHook(async () => {
      await llmEngine.unload();
      await visionEngine.unload();
    });
    const orchestrator = new PublishOrchestrator(db, credStore);

    configureLocalServices({ db, credStore, orchestrator, modelManager, llmEngine });
    configureAiEngine({ modelManager, llmEngine, visionEngine, db });
    singletonsRef.current = { db, credStore, modelManager, llmEngine, visionEngine, orchestrator };
  }

  const { db, credStore, modelManager, llmEngine, visionEngine, orchestrator } = singletonsRef.current;

  const recommendedTier = useMemo(
    () => recommendTierForMemory(Device.totalMemory ?? null),
    []
  );
  const [installedModels, setInstalledModels] = useState<InstalledModelState[]>(() =>
    modelManager.listInstalled()
  );
  const [appSettings, setAppSettings] = useState<LocalAppSettings>(() => db.getAppSettings());
  const [downloadState, setDownloadState] = useState<DownloadProgressState>(
    INITIAL_DOWNLOAD_STATE
  );
  const [tokenWarnings, setTokenWarnings] = useState<TokenAgeWarning[]>([]);
  const [isModelLoaded, setIsModelLoaded] = useState(false);

  const refreshLocalState = useCallback(async () => {
    setInstalledModels(modelManager.listInstalled());
    setAppSettings(db.getAppSettings());
    setIsModelLoaded(llmEngine.isLoaded());
    const creds = await credStore.load();
    setTokenWarnings(getTokenAgeWarnings(creds));
    queryClient.invalidateQueries();
  }, [credStore, db, llmEngine, modelManager, queryClient]);

  useEffect(() => {
    void (async () => {
      try {
        const creds = await credStore.load();
        const warnings = getTokenAgeWarnings(creds);
        setTokenWarnings(warnings);
        for (const w of warnings) {
          db.addNotification({
            id: `token_warn_${w.platform}`,
            event_type: 'TOKEN_EXPIRING',
            title: `${w.platform.toUpperCase()} Token Age Warning`,
            message: `Your ${w.platform} credential was updated ${w.daysOld} days ago. Refresh it soon in Settings.`,
            created_at: Date.now(),
          });
        }
        const active = modelManager.getActiveModel();
        if (active && db.getAppSettings().memory_mode === 'resident') {
          try {
            await llmEngine.loadModel(active.fileUri, recommendedTier.recommendedThreads);
            setIsModelLoaded(true);
          } catch {
            setIsModelLoaded(false);
          }
        }
      } catch {
        // Non-blocking startup recovery
      }
    })();
  }, [credStore, db, llmEngine, modelManager, recommendedTier.recommendedThreads]);

  const downloadModelTier = useCallback(
    async (tier: ModelTierId) => {
      try {
        await modelManager.downloadTier(tier, setDownloadState);
        await refreshLocalState();
      } catch (err) {
        setDownloadState({
          ...INITIAL_DOWNLOAD_STATE,
          phase: 'error',
          errorMessage: err instanceof Error ? err.message : 'Download failed',
        });
        throw err;
      }
    },
    [modelManager, refreshLocalState]
  );

  const cancelModelDownload = useCallback(() => {
    modelManager.cancelDownload();
    setDownloadState(INITIAL_DOWNLOAD_STATE);
  }, [modelManager]);

  const activateModelTier = useCallback(
    async (tier: ModelTierId) => {
      await modelManager.activateTier(tier);
      const active = modelManager.getActiveModel();
      if (active && db.getAppSettings().memory_mode === 'resident') {
        await llmEngine.loadModel(active.fileUri, recommendedTier.recommendedThreads);
      }
      await refreshLocalState();
    },
    [db, llmEngine, modelManager, recommendedTier.recommendedThreads, refreshLocalState]
  );

  const deleteModelTier = useCallback(
    async (tier: ModelTierId) => {
      await modelManager.deleteTier(tier);
      await refreshLocalState();
    },
    [modelManager, refreshLocalState]
  );

  const importLocalModelFile = useCallback(async () => {
    const rec = await modelManager.importLocalModel();
    await refreshLocalState();
    return rec;
  }, [modelManager, refreshLocalState]);

  const updateAppSettings = useCallback(
    (patch: Partial<LocalAppSettings>) => {
      const updated = db.updateAppSettings(patch);
      setAppSettings(updated);
      queryClient.invalidateQueries({ queryKey: ['settings'] });
    },
    [db, queryClient]
  );

  const hasVisionPack = useMemo(
    () => Boolean(modelManager.getInstalledVisionPair()),
    [installedModels, modelManager]
  );

  return (
    <PostHubContext.Provider
      value={{
        db,
        credStore,
        modelManager,
        llmEngine,
        visionEngine,
        orchestrator,
        hasVisionPack,
        installedModels,
        appSettings,
        downloadState,
        recommendedTier,
        tokenWarnings,
        isModelLoaded,
        refreshLocalState,
        downloadModelTier,
        cancelModelDownload,
        activateModelTier,
        deleteModelTier,
        importLocalModelFile,
        updateAppSettings,
      }}
    >
      {children}
    </PostHubContext.Provider>
  );
}

export function usePostHub(): PostHubContextValue {
  const ctx = useContext(PostHubContext);
  if (!ctx) throw new Error('usePostHub must be used within PostHubProvider');
  return ctx;
}
