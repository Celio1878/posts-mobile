import { initLlama, type LlamaContext } from 'llama.rn';
import { Platform } from 'react-native';
import { VISION_POST_SCHEMA, clampText, type VisionPostAnalysis } from '@/engine/prompts';

function toNativePath(fileUri: string): string {
  return fileUri.startsWith('file://') ? fileUri.slice(7) : fileUri;
}

export class OnDeviceVisionEngine {
  private ctx: LlamaContext | null = null;
  private loadedKey: string | null = null;
  private mutex: Promise<void> = Promise.resolve();

  private runSerialized<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.mutex.then(fn, fn);
    this.mutex = run.then(
      () => undefined,
      () => undefined
    );
    return run;
  }

  async unload(): Promise<void> {
    return this.runSerialized(async () => {
      if (this.ctx) {
        await this.ctx.release();
        this.ctx = null;
        this.loadedKey = null;
      }
    });
  }

  async analyzeImage(params: {
    modelUri: string;
    mmprojUri: string;
    imageUri: string;
    hint?: string;
    tone?: string;
  }): Promise<VisionPostAnalysis> {
    return this.runSerialized(async () => {
      const modelPath = toNativePath(params.modelUri);
      const mmprojPath = toNativePath(params.mmprojUri);
      const key = `${modelPath}|${mmprojPath}`;

      if (!this.ctx || this.loadedKey !== key) {
        if (this.ctx) {
          await this.ctx.release();
          this.ctx = null;
        }
        const ctx = await initLlama({
          model: modelPath,
          n_ctx: 2048,
          n_batch: 256,
          n_threads: Platform.OS === 'android' ? 4 : 6,
          n_gpu_layers: Platform.OS === 'ios' ? 99 : 0,
          ctx_shift: false,
          use_mmap: true,
        });
        const mmCtx = ctx as LlamaContext & {
          initMultimodal?: (opts: { path: string; use_gpu?: boolean }) => Promise<boolean>;
        };
        if (typeof mmCtx.initMultimodal === 'function') {
          await mmCtx.initMultimodal({ path: mmprojPath, use_gpu: Platform.OS === 'ios' });
        }
        this.ctx = ctx;
        this.loadedKey = key;
      }

      const imagePath = toNativePath(params.imageUri);
      const res = await this.ctx.completion({
        messages: [
          {
            role: 'system',
            content:
              'You are PostHub Vision. Inspect the image and return strict JSON: alt_text (<=200 chars), ' +
              'visual_summary, instagram_caption, linkedin_draft (scannable with specific question + hashtags, zero clichés), ' +
              'and twitter_draft (<=240 chars + 1-2 hashtags).',
          },
          {
            role: 'user',
            content: [
              { type: 'image_url', image_url: { url: imagePath } },
              {
                type: 'text',
                text: `Tone: ${params.tone || 'Direct & insightful'}\nContext: ${params.hint?.trim() || 'Describe this image and turn it into social posts.'}`,
              },
            ],
          },
        ],
        n_predict: 600,
        temperature: 0.35,
        response_format: {
          type: 'json_schema',
          json_schema: { strict: true, schema: VISION_POST_SCHEMA },
        },
      });

      const raw = res.content?.trim() || res.text?.trim() || '';
      const parsed = JSON.parse(raw) as Partial<VisionPostAnalysis>;
      return {
        alt_text: clampText(parsed.alt_text || 'Visual attachment analyzed offline.', 240),
        visual_summary: (parsed.visual_summary || '').trim(),
        instagram_caption: clampText(parsed.instagram_caption || parsed.visual_summary || '', 2200),
        linkedin_draft: clampText(parsed.linkedin_draft || parsed.visual_summary || '', 3000),
        twitter_draft: clampText(parsed.twitter_draft || parsed.alt_text || '', 280),
      };
    });
  }
}
