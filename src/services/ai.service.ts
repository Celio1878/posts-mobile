import { evaluateScorecard, type EditorialScorecard } from '@/engine/editorialCritic';
import type { OnDeviceLlmEngine } from '@/engine/llmEngine';
import { retrieveVoiceExamples } from '@/engine/localRag';
import type { OmnichannelGenerationResult, VisionPostAnalysis } from '@/engine/prompts';
import type { OnDeviceVisionEngine } from '@/engine/visionEngine';
import type { ModelManager } from '@/models/modelManager';
import type { LocalPostHubDb } from '@/storage/localDatabase';
import type { SocialPlatform } from '@/types/index';

let _aiDeps: {
  modelManager: ModelManager;
  llmEngine: OnDeviceLlmEngine;
  visionEngine?: OnDeviceVisionEngine;
  db: LocalPostHubDb;
} | null = null;

export function configureAiEngine(deps: {
  modelManager: ModelManager;
  llmEngine: OnDeviceLlmEngine;
  visionEngine?: OnDeviceVisionEngine;
  db: LocalPostHubDb;
}): void {
  _aiDeps = deps;
}

async function ensureReadyEngine(): Promise<OnDeviceLlmEngine> {
  if (!_aiDeps) throw new Error('AI engine not initialized.');
  const active = _aiDeps.modelManager.getActiveModel();
  if (active && !_aiDeps.llmEngine.isLoaded()) {
    await _aiDeps.llmEngine.loadModel(active.fileUri);
  }
  return _aiDeps.llmEngine;
}

export const AiService = {
  async generateOmnichannelContent(
    prompt: string,
    platforms: SocialPlatform[],
    topic?: string,
    tone?: string
  ): Promise<OmnichannelGenerationResult> {
    if (!prompt.trim()) throw new Error('Prompt is required.');
    const engine = await ensureReadyEngine();
    const pastPosts = _aiDeps ? _aiDeps.db.listPosts({ limit: 30, offset: 0 }).items : [];
    const voiceExamples = retrieveVoiceExamples(`${topic || ''} ${prompt}`, pastPosts, 3);
    const res = await engine.generateOmnichannelDraft({
      prompt,
      platforms,
      topic,
      tone,
      voiceExamples,
    });
    if (_aiDeps && _aiDeps.db.getAppSettings().memory_mode === 'sequential' && engine.isLoaded()) {
      await engine.unload();
    }
    return res;
  },

  async refinePost(
    currentText: string,
    instruction: string,
    platform: SocialPlatform | string,
    tone?: string
  ): Promise<{ content: string; substack_title?: string; substack_subtitle?: string }> {
    if (!instruction.trim()) throw new Error('Refinement instruction is required.');
    const engine = await ensureReadyEngine();
    const res = await engine.refineCopy({ currentText, instruction, platform, tone });
    if (_aiDeps && _aiDeps.db.getAppSettings().memory_mode === 'sequential' && engine.isLoaded()) {
      await engine.unload();
    }
    return res;
  },

  async analyzeImageOffline(
    imageUri: string,
    hint?: string,
    tone?: string
  ): Promise<VisionPostAnalysis> {
    if (!_aiDeps || !_aiDeps.visionEngine) {
      throw new Error('Offline Vision engine is not initialized.');
    }
    const pair = _aiDeps.modelManager.getInstalledVisionPair();
    if (!pair) {
      throw new Error('Install the SmolVLM2 500M Vision pack in Local AI Models first.');
    }
    // Unload resident text LLM first on mobile to avoid RAM pressure during VLM inference.
    if (_aiDeps.llmEngine.isLoaded()) {
      await _aiDeps.llmEngine.unload();
    }
    try {
      return await _aiDeps.visionEngine.analyzeImage({
        modelUri: pair.modelUri,
        mmprojUri: pair.mmprojUri,
        imageUri,
        hint,
        tone,
      });
    } finally {
      await _aiDeps.visionEngine.unload();
    }
  },

  scoreDrafts(platformsContent: Record<string, string | undefined>): EditorialScorecard {
    return evaluateScorecard(platformsContent);
  },
};
