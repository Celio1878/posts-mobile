import { initLlama, type LlamaContext } from 'llama.rn';
import { Platform } from 'react-native';
import {
  evaluatePlatformCopy,
  evaluateScorecard,
  sanitizeSubstackHtml,
} from '@/engine/editorialCritic';
import {
  HOOK_VARIANTS_SCHEMA,
  PLATFORM_TOKEN_BUDGETS,
  REFINE_COPY_SCHEMA,
  SINGLE_PLATFORM_SCHEMA,
  SUBSTACK_ARTICLE_SCHEMA,
  buildCriticRepairMessages,
  buildGroundedContext,
  buildHookMessages,
  buildPlatformMessages,
  buildRefineMessages,
  clampText,
  offlineDraftFallback,
  type HookVariant,
  type OmnichannelGenerationResult,
  type SourceArticleSummary,
  type VoiceExampleRef,
} from '@/engine/prompts';
import type { SocialPlatform, SubstackArticlePayload } from '@/types/index';

function toNativePath(fileUri: string): string {
  return fileUri.startsWith('file://') ? fileUri.slice(7) : fileUri;
}

export class OnDeviceLlmEngine {
  private ctx: LlamaContext | null = null;
  private loadedPath: string | null = null;
  private mutex: Promise<void> = Promise.resolve();

  private runSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.mutex.then(fn, fn);
    this.mutex = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  isLoaded(): boolean {
    return this.ctx !== null;
  }

  async loadModel(fileUri: string, threads = 4): Promise<void> {
    const cleanPath = toNativePath(fileUri);
    const effectiveThreads =
      Platform.OS === 'android'
        ? Math.min(4, Math.max(2, threads))
        : Math.min(6, Math.max(2, threads));

    return this.runSerialized(async () => {
      if (this.ctx && this.loadedPath === cleanPath) return;
      if (this.ctx) {
        await this.ctx.release();
        this.ctx = null;
        this.loadedPath = null;
      }
      this.ctx = await initLlama({
        model: cleanPath,
        n_ctx: 4096,
        n_batch: 256,
        n_threads: effectiveThreads,
        n_gpu_layers: Platform.OS === 'ios' ? 99 : 0,
        flash_attn_type: 'auto',
        cache_type_k: 'q8_0',
        cache_type_v: 'q8_0',
        ctx_shift: true,
        use_mmap: true,
        use_mlock: false,
      });
      this.loadedPath = cleanPath;
    });
  }

  async unload(): Promise<void> {
    return this.runSerialized(async () => {
      if (this.ctx) {
        await this.ctx.release();
        this.ctx = null;
        this.loadedPath = null;
      }
    });
  }

  private async runJsonSchema(
    messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }>,
    schema: Record<string, unknown>,
    nPredict: number,
    temperature = 0.45
  ): Promise<Record<string, unknown> | null> {
    if (!this.ctx) return null;
    await this.ctx.clearCache(false).catch(() => undefined);
    const res = await this.ctx.completion({
      messages,
      n_predict: nPredict,
      temperature,
      penalty_repeat: 1.1,
      enable_thinking: false,
      reasoning_format: 'none',
      response_format: {
        type: 'json_schema',
        json_schema: { strict: true, schema },
      },
    });
    const raw = res.content?.trim() || res.text?.trim() || '';
    try {
      const parsed = JSON.parse(raw) as unknown;
      return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : null;
    } catch {
      return null;
    }
  }

  async generateOmnichannelDraft(params: {
    prompt: string;
    topic?: string;
    tone?: string;
    platforms: SocialPlatform[];
    sourceArticles?: SourceArticleSummary[];
    voiceExamples?: VoiceExampleRef[];
  }): Promise<OmnichannelGenerationResult> {
    return this.runSerialized(async () => {
      if (!this.ctx) {
        return offlineDraftFallback(params);
      }

      const contextBlock = buildGroundedContext(params);
      const platformsOut: Partial<Record<SocialPlatform, string>> = {};
      let substackArticle: SubstackArticlePayload | null = null;
      const repairedPlatforms: SocialPlatform[] = [];

      // Per-platform structured JSON-Schema passes prevent 900-token starvation across channels.
      for (const platform of params.platforms) {
        const schema = platform === 'substack' ? SUBSTACK_ARTICLE_SCHEMA : SINGLE_PLATFORM_SCHEMA;
        const budget = PLATFORM_TOKEN_BUDGETS[platform] ?? 650;
        const parsed = await this.runJsonSchema(
          buildPlatformMessages({ platform, contextBlock }),
          schema,
          budget,
          0.45
        );

        if (platform === 'substack') {
          const title =
            typeof parsed?.title === 'string' && parsed.title.trim()
              ? parsed.title.trim()
              : clampText(params.prompt, 90);
          const subtitle = typeof parsed?.subtitle === 'string' ? parsed.subtitle.trim() : '';
          const bodyHtml = sanitizeSubstackHtml(
            typeof parsed?.body_html === 'string' && parsed.body_html.trim()
              ? parsed.body_html
              : `<h2>${title}</h2><p>${params.prompt}</p>`
          );
          substackArticle = { title, subtitle, body_html: bodyHtml };
          platformsOut.substack = bodyHtml;
        } else {
          const limit =
            platform === 'twitter' ? 280 : platform === 'instagram' ? 2200 : platform === 'linkedin' ? 3000 : 5000;
          let text =
            typeof parsed?.content === 'string' && parsed.content.trim()
              ? parsed.content.trim()
              : offlineDraftFallback({ ...params, platforms: [platform] }).platforms[platform] || params.prompt;

          // Hybrid Editorial Critic: 1 targeted repair pass only if blocking errors appear.
          const initialScore = evaluatePlatformCopy(platform, text);
          if (!initialScore.passed && initialScore.violations.some((v) => v.severity === 'error')) {
            const violationsText = initialScore.violations.map((v) => `- [${v.rule}] ${v.message}`).join('\n');
            const repaired = await this.runJsonSchema(
              buildCriticRepairMessages({ platform, currentText: text, violationsText }),
              SINGLE_PLATFORM_SCHEMA,
              budget,
              0.25
            );
            if (typeof repaired?.content === 'string' && repaired.content.trim()) {
              text = repaired.content.trim();
              repairedPlatforms.push(platform);
            }
          }
          platformsOut[platform] = clampText(text, limit);
        }
      }

      // Generate 3 A/B Hook Variants
      let hookVariants: HookVariant[] = [];
      const parsedHooks = await this.runJsonSchema(
        buildHookMessages(params.prompt, params.topic),
        HOOK_VARIANTS_SCHEMA,
        200,
        0.6
      );
      if (
        parsedHooks &&
        typeof parsedHooks.curiosity === 'string' &&
        typeof parsedHooks.contrarian === 'string' &&
        typeof parsedHooks.data_driven === 'string'
      ) {
        hookVariants = [
          { style: 'curiosity', hook: parsedHooks.curiosity.trim() },
          { style: 'contrarian', hook: parsedHooks.contrarian.trim() },
          { style: 'data_driven', hook: parsedHooks.data_driven.trim() },
        ];
      }

      return {
        platforms: platformsOut,
        substack_article: substackArticle,
        hook_variants: hookVariants,
        scorecard: evaluateScorecard(platformsOut),
        repaired_platforms: repairedPlatforms,
        usedFallback: false,
      };
    });
  }

  async refineCopy(params: {
    currentText: string;
    instruction: string;
    platform: SocialPlatform | string;
    tone?: string;
  }): Promise<{ content: string; substack_title?: string; substack_subtitle?: string }> {
    return this.runSerialized(async () => {
      if (!this.ctx) {
        return { content: params.currentText };
      }
      const parsed = await this.runJsonSchema(
        buildRefineMessages(params),
        REFINE_COPY_SCHEMA,
        650,
        0.35
      );
      if (!parsed) return { content: params.currentText };
      return {
        content: typeof parsed.content === 'string' ? parsed.content.trim() : params.currentText,
        substack_title:
          typeof parsed.substack_title === 'string' ? parsed.substack_title.trim() : undefined,
        substack_subtitle:
          typeof parsed.substack_subtitle === 'string' ? parsed.substack_subtitle.trim() : undefined,
      };
    });
  }
}
