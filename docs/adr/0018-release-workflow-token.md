# ADR-0018: Release workflow + remote-LLM access token + connection check

- Status: accepted
- Date: 2026-12-18

## Context

Three asks: (1) a release workflow that produces an installable (unsigned /
internal) Android APK, (2) an access token the user can enter in the app and
persist, which the app sends to authorize remote LLM calls, and (3) a
connection check on the Settings screen so users can verify URL + token before
analyzing.

## Decision

### 1. Release workflow (internal APK)
- `.github/workflows/release.yml` triggers on `workflow_dispatch` and `push` of
  `v*` tags.
- Uses **EAS** (per AGENTS.md): `npx eas-cli@latest build --platform android
  --profile preview --non-interactive` (the `preview` profile is
  `distribution: "internal"`, producing a sideloadable APK — not Play-signed,
  i.e. "unsigned" for store purposes). Requires the `EXPO_TOKEN` repo secret.
- Fetches the APK URL via `eas build:list --json`, downloads it, and publishes
  it as a GitHub Release via `softprops/action-gh-release`.
- Store-signed AAB comes later via the `production` profile; this is the first,
  internal step.

### 2. Remote access token
- **Server** (`server/main.py`): optional env `REDFLAGGER_TOKEN`. When set,
  `GET /health` and `POST /analyze` require `Authorization: Bearer <token>`
  (else 401). `create_app(engine, token)` accepts an explicit token for tests;
  the module-level app reads the env. CORS already allows the header.
- **App**: `AppSettings` gains `remoteToken: string` (default `""`), persisted
  with the other settings via AsyncStorage. `remoteHealth` and `remoteAnalysis`
  adapters accept an options object (`{ token, timeoutMs }`) and add the
  `Authorization` header when a token is present.
  - Trade-off documented: AsyncStorage/localStorage is plaintext at rest; for
    production, move the token to `expo-secure-store`/keychain on native (web
    fallback localStorage) — tracked as a follow-up.
- Settings screen adds a **Remote API token** field (`secureTextEntry`,
  testID `settings-token-input`) saved with the rest of settings.

### 3. Connection check
- Settings screen adds **Check connection** (`settings-check-connection`):
  calls `createRemoteHealthAdapter(apiUrl, { token }).check()` with the current
  (unsaved) form values and shows a result line
  (`settings-connection-result`): `Connected · <model>`, `Server rejected the
  token (HTTP 401).`, `Server responded with HTTP <n>.`, or `Could not reach
  the server.`
- `RemoteHealth` gains `status` (HTTP code, `0` when unreachable) so the UI can
  distinguish 401 from other failures; the footer ticker keeps using `ok`.
- The Home footer health check now also sends the stored token, so the
  engine-status footer reflects authenticated reachability.

### Verification
- `make check` (app unit tests incl. token plumbing + connection check) and
  `make server-test` (auth 401/200 paths) must pass; `npx expo-doctor` clean;
  web export builds. The GitHub workflow is CI-only (cannot run here without
  `EXPO_TOKEN`); it is validated by inspection + documented secrets.

## Consequences
- Remote LLM access can be gated per deployment with a shared bearer token.
- A missing/wrong token shows a clear 401 in both the footer (offline) and the
  Settings connection check.
- Rejected: baking the token into the app config (leaks); making `/health`
  public when auth is on (would hide token problems); SecureStore-only storage
  now (no web support, breaks the web preview/e2e path).
