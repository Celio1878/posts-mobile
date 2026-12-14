import { describe, expect, test } from 'bun:test';
import fs from 'node:fs';
import path from 'node:path';
import { Database } from 'bun:sqlite';
import { getMobileCredentialsManual, type MobileManualChannelId } from '../constants/credentialsManual';
import { startByoPkceOAuth } from '../publishers/oauthPkce';
import { ApiService, configureLocalServices } from '../services/api.service';
import { CredentialStore } from '../storage/credentialStore';
import { LocalPostHubDb } from '../storage/localDatabase';
import type { SqlBindParam, SqliteDriver } from '../storage/sqliteTypes';
import { ModelManager } from '../models/modelManager';
import { OnDeviceLlmEngine } from '../engine/llmEngine';
import { PublishOrchestrator } from '../publishers/orchestrator';

function createMemoryDriver(): SqliteDriver {
  const sqlite = new Database(':memory:');
  return {
    execSync: (sql) => sqlite.exec(sql),
    runSync: (sql, params: SqlBindParam[] = []) => {
      sqlite.query(sql).run(...(params as any[]));
    },
    getFirstSync: <T,>(sql: string, params: SqlBindParam[] = []) => {
      return (sqlite.query(sql).get(...(params as any[])) as T | undefined) ?? null;
    },
    getAllSync: <T,>(sql: string, params: SqlBindParam[] = []) => {
      return sqlite.query(sql).all(...(params as any[])) as T[];
    },
  };
}

describe('PostHub Mobile Credentials Manual, BYO OAuth & Layout Hardening', () => {
  test('credentialsManual covers all 5 sections in EN and PT with HTTPS portals and zero raw secrets', () => {
    const en = getMobileCredentialsManual('en');
    const pt = getMobileCredentialsManual('pt');

    const expectedIds: MobileManualChannelId[] = ['linkedin', 'twitter', 'meta', 'substack', 'image-host'];
    expect(en.channels.map((c) => c.id)).toEqual(expectedIds);
    expect(pt.channels.map((c) => c.id)).toEqual(expectedIds);

    for (const langPack of [en, pt]) {
      expect(langPack.tokenLifecycle.length).toBeGreaterThanOrEqual(5);
      expect(langPack.troubleshooting.length).toBeGreaterThanOrEqual(4);
      for (const ch of langPack.channels) {
        expect(ch.portalUrl.startsWith('https://')).toBe(true);
        expect(ch.inlineSteps.length).toBeGreaterThanOrEqual(3);
        expect(ch.steps.length).toBeGreaterThanOrEqual(3);
      }
    }

    const serialized = JSON.stringify({ en, pt });
    expect(serialized).not.toMatch(/sk-[A-Za-z0-9]{20,}/);
    expect(serialized).not.toMatch(/EAAG[A-Za-z0-9]{20,}/);
  });

  test('startByoPkceOAuth uses HTTPS bridge + m. state prefix by default and ApiService persists BYO keys', async () => {
    const session = await startByoPkceOAuth({
      platform: 'linkedin',
      clientId: 'demo-linkedin-client',
      clientSecret: 'demo-linkedin-secret',
    });
    expect(session.redirectUri).toBe('https://aldeon.app/postshub/oauth/callback');
    expect(session.state.startsWith('m.')).toBe(true);
    expect(session.authUrl).toContain(encodeURIComponent('https://aldeon.app/postshub/oauth/callback'));

    const db = new LocalPostHubDb(createMemoryDriver());
    const credStore = new CredentialStore();
    await credStore.clear();
    const modelManager = new ModelManager(db);
    const llmEngine = new OnDeviceLlmEngine();
    const orchestrator = new PublishOrchestrator(db, credStore);
    configureLocalServices({ db, credStore, orchestrator, modelManager, llmEngine });

    const oauthRes = await ApiService.startOAuth('meta', undefined, {
      client_id: 'meta-app-123',
      client_secret: 'meta-sec-456',
    });
    expect(oauthRes.available).toBe(true);
    expect(oauthRes.auth_url).toContain('facebook.com');

    const stored = await credStore.load();
    expect(stored.facebook_app_id).toBe('meta-app-123');
    expect(stored.facebook_app_secret).toBe('meta-sec-456');
  });

  test('Crash and layout regression guards across Splash, KeyboardToolbar, Modals, and Tabs', () => {
    const srcRoot = path.resolve(import.meta.dir, '..');

    const splashSrc = fs.readFileSync(path.join(srcRoot, 'components/AnimatedSplashScreen.tsx'), 'utf8');
    expect(splashSrc).not.toContain("filter: 'blur(");
    expect(splashSrc).not.toContain('runOnJS');
    expect(splashSrc).toContain('scheduleOnRN');

    const toolbarSrc = fs.readFileSync(
      path.join(srcRoot, 'components/keyboard/AppKeyboardToolbar.tsx'),
      'utf8'
    );
    expect(toolbarSrc).toContain('opacity="FF"');
    expect(toolbarSrc).toContain('onPress={onDone}');

    const coverSrc = fs.readFileSync(path.join(srcRoot, 'components/CoverStudioModal.tsx'), 'utf8');
    expect(coverSrc).toContain('if (!visible) return null');
    expect(coverSrc).toContain('safeMatchFont');

    const editSrc = fs.readFileSync(path.join(srcRoot, 'components/EditPostModal.tsx'), 'utf8');
    expect(editSrc).toContain('onRequestClose={onClose}');
    expect(editSrc).toContain('useSafeAreaInsets');
    expect(editSrc).not.toContain('KeyboardAwareScrollView');

    const notifSrc = fs.readFileSync(path.join(srcRoot, 'components/NotificationsModal.tsx'), 'utf8');
    expect(notifSrc).not.toContain('TouchableWithoutFeedback');
    expect(notifSrc).toContain('StyleSheet.absoluteFill');

    const queueSrc = fs.readFileSync(path.join(srcRoot, 'app/(tabs)/queue.tsx'), 'utf8');
    expect(queueSrc).toContain('filtersScrollView');

    const settingsSrc = fs.readFileSync(path.join(srcRoot, 'app/(tabs)/settings.tsx'), 'utf8');
    expect(settingsSrc).toContain('KeyboardAwareScrollView');
    expect(settingsSrc).toContain('/credentials-manual');
  });
});
