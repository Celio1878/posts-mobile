# PostHub Mobile

100% free, open-source (**Apache-2.0**), zero-login, local-first multi-platform social publishing studio for **LinkedIn**, **X**, **Substack**, **Facebook**, and **Instagram**.

## Architecture
- **Expo SDK 58 & React Native 0.88.1**
- **Local SQLite WAL (`expo-sqlite`):** Stores posts, approval queue, schedule config, custom RSS feeds, Creator Voice Memory, installed models, and portable `schema_version: 1` JSON backups.
- **OS Keychain (`expo-secure-store`):** Stores your social API tokens, Substack session cookies, and optional BYO OAuth keys locally on device (with masked-secret ASCII guards).
- **On-Device AI (`llama.rn`):** 4 Apache-2.0 text GGUF tiers (`Qwen2.5-0.5B`, `Qwen2.5-1.5B`, `Qwen3-1.7B`, `Qwen3-4B`) + `SmolVLM2-500M` offline Vision-to-Post, streaming SHA-256 verification, dedicated per-platform JSON-Schema passes, Local BM25 + 3-gram RAG, Hybrid Editorial Critic (`0–100` Scorecard + A/B hooks), and offline template fallback.
- **Local Cover Studio (`@shopify/react-native-skia`):** 0 MB offline cover-card generator (`16:9`, `1:1`, `4:5`) + device photo picker.
- **Direct Native Publishing:** Publishes directly from your device to LinkedIn, X, Facebook, Instagram, and Substack (ProseMirror JSON + silent reauth) plus `expo-sharing` fallback — zero backend servers required.

## Quick Start
```bash
bun install
bun run typecheck
bun run test
npx expo run:android
```

## Release & iOS SDK Versioning
- **Marketing Version (`CFBundleShortVersionString`):** Defined by `version` in `package.json` (fed into `app.config.ts` `version` and `runtimeVersion: { policy: 'appVersion' }`). Once an App Store train closes (e.g., `1.0.0`), bump `package.json` `version` (e.g., to `2.0.0`) before submitting new TestFlight builds to avoid `90186` / `90062`.
- **Build Number (`CFBundleVersion`):** Managed remotely via EAS `"appVersionSource": "remote"` and `"autoIncrement": true` in `eas.json`.
- **iOS SDK Readiness (`ITMS-90725`):** `eas.json` pins `ios.image: "latest"` for cloud builds executed via `eas-deploy.yml` on `ubuntu-latest` (`Node 26`, `Bun latest`, `--auto-submit --no-wait`, behind 5-pillar CI; `52` unit tests). Starting **April 2027**, App Store Connect requires builds compiled with **iOS 27 SDK / Xcode 27+**.
