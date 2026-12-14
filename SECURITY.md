# Security Policy — PostsHub Mobile

PostsHub Mobile is a 100% local-first, zero-account, open-source (Apache-2.0) application:
- **Zero User Accounts:** No login, no Firebase Auth, no central user database.
- **On-Device Storage:** Posts, drafts, schedules, and custom RSS feeds are stored in local SQLite (`posthub_local.db`).
- **OS Keychain Credentials:** Social API tokens, cookies, and OAuth keys are stored exclusively in `expo-secure-store` (iOS Keychain / Android Keystore) and are never sent to any Aldeon backend.
- **Verified Model Downloads:** Optional GGUF models are verified with constant-memory streaming SHA-256 before activation.

To report a security vulnerability, email `security@aldeon.app` or `support@aldeon.app`.
