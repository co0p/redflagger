# ADR-0012: Remote deep scan, settings persistence, and response validation

- Status: inactive
- Date: 2026-12-16

## Context

The Tier-3 backend exists (mock or real Qwen2.5-3B) and the app shows its
connectivity, but the app cannot call it yet. Phase 7 requires an opt-in
"Deep scan (server)" action after Tier 1, a settings screen for API URL + toggle
with persistence, and validation of untrusted server JSON with graceful
fallback to the local result.

## Decision

- **Runtime contract guard** (`src/domain/parseAnalysis.ts`): `CATEGORIES`
  becomes an exported `as const` array in `domain/types.ts`; `parseAnalysis(value:
  unknown): AnalysisResult` validates every field (riskScore 0–100, rating,
  overallConfidence 0–1, source, optional model, flags with valid category /
  severity / confidence / string snippet + explanation) and throws
  `Invalid analysis response: …` on any mismatch.
- **Remote adapter** (`src/adapters/remoteAnalysis.ts`):
  `createRemoteAnalysisAdapter(baseUrl, timeoutMs = 120_000)` implements
  `AnalysisPort`: `POST {baseUrl}/analyze` with `{ text }`, JSON headers,
  `AbortController` timeout (3B CPU inference takes ~50 s; 2 min headroom).
  Maps non-OK → `Remote analysis failed (HTTP n).`, invalid JSON/contract →
  clear errors, `AbortError` → timed-out message, `TypeError` (network) →
  unavailable message. Forces `source: 'remote'` after validation.
- **Settings**:
  - Domain `AppSettings { remoteApiUrl, remoteEnabled }`.
  - Port `SettingsStoragePort { load(), save(settings) }`.
  - Adapter `createSettingsStorageAdapter()` uses
    `@react-native-async-storage/async-storage` (key `redflagger.settings.v1`).
    Chosen over SecureStore because the stored values are a URL and a boolean,
    not secrets, and AsyncStorage works on iOS, Android, and web (SecureStore
    has no web support; prefer it if API keys are added later). Corrupt values
    load as `null`.
  - Use cases `getSettings` (returns defaults on missing/corrupt/storage error;
    default URL `EXPO_PUBLIC_REMOTE_API_URL ?? 'http://localhost:8088'`,
    `remoteEnabled: false` so nothing is sent remotely without opt-in) and
    `saveSettings` (trims/normalizes trailing slashes; accepts `http(s)://…`
    URLs or relative `/…` paths such as the Docker web build's `/api`; rejects
    anything else).
  - `DEFAULT_REMOTE_API_URL` moves from the health adapter to
    `usecases/settings.ts`; health and remote-analysis adapters use the
    configured URL.
- **Settings screen** (`src/app/settings.tsx`): loads current settings on mount,
  API URL input, Switch "Enable remote deep scan", Save button (validates +
  persists), saved/error messages, privacy note, back-home link.
- **Home screen**:
  - The 1 s ticker reads settings each tick (so changes made on the Settings
    screen apply when navigating back) and creates the health adapter with the
    configured URL.
  - With a local (`source: 'rules'`) result and `remoteEnabled`, show **Deep
    scan (server)**. It runs `analyzeText(text, { analysis: remoteAdapter })`;
    success replaces the displayed result (insights show Remote LLM + model),
    failure keeps the local result and shows an inline `deepScanError`; a
    spinner shows while scanning.
- **testIDs** added: settings screen controls, `deepScanButton`,
  `deepScanSpinner`, `deepScanError`, `deepScanLoading`.
- **Tests** (fail-first): `parseAnalysis` guard, remote adapter (success, HTTP
  error, invalid contract, network error, timeout), settings use cases,
  storage adapter with mocked AsyncStorage, settings screen (load/save/validate),
  Home screen deep scan success/failure/hidden-when-disabled.

## Consequences

- Remote analysis is strictly opt-in and the local result is never lost on a
  remote failure; server JSON is validated before entering the app.
- Storing settings in AsyncStorage means no secrets are protected there — add
  SecureStore/keychain storage if an API key setting is introduced.
- Default remote URL differs by target: web Docker build inlines `/api`
  (nginx proxy); local native/web dev defaults to `http://localhost:8088`.
- Rejected: fetching directly inside the screen (untestable, couples UI to
  HTTP); trusting server JSON (malformed responses could break rendering);
  discarding the local result while remote runs (worse UX); SecureStore now
  (no web support, values are non-sensitive).
