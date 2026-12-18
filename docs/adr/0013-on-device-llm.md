# ADR-0013: Tier-2 on-device LLM via react-native-executorch (Qwen2.5 1.5B)

- Status: inactive
- Date: 2026-12-16

## Context

Phase 8 adds an offline, private LLM tier on the phone. `react-native-executorch`
is at **1.0.0** (Dec 2026) with a new imperative API
(`download(models.llm.QWEN2_5_1_5B.DEFAULT)` → `createLLMChatSession` →
`sendMessage` / `reset`) and requires a **development build** (custom native
C++ libs; Expo Go unsupported), New Architecture, iOS 17+, Android 8+
(minSdk 26). Peer resolution on Expo SDK 58 is subtle: expo-router pulls
`react-native-reanimated`, which must match the SDK-bundled version
(`4.7.1`, requiring worklets `0.13.x`), while executorch 1.0.0 requires
worklets `>=0.10 <0.14`. `npx expo install` alone pulled reanimated 4.8.1 /
worklets 0.14 and caused ERESOLVE; only the executorch nightly allowed 0.14,
which is avoided.

## Decision

- **Dependencies** (pinned to a compatible set):
  - `react-native-executorch@^1.0.0`
  - `react-native-worklets@0.13.3`, `react-native-reanimated@4.7.1`
  - `react-native-blob-util` (config plugin added by Expo)
  - `expo-build-properties`; `package.json` has
    `"react-native-executorch": { "features": ["llm"] }` so only the LLM native
    artifacts (xnnpack/mlx/vulkan) are downloaded.
  - `app.json`: `ios.deploymentTarget: "17.0"` (built-in since SDK 56) and
    Android `minSdkVersion: 26` via expo-build-properties.
- **Model**: **Qwen2.5 1.5B Instruct** (`models.llm.QWEN2_5_1_5B.DEFAULT`),
  downloaded/cached on first use by executorch; label `qwen2.5-1.5b-instruct`.
  Telemetry disabled (`setTelemetryEnabled(false)`) on load.
- **Platform-specific runtime** (keeps web and Jest free of native imports):
  - `src/adapters/onDeviceRuntime.types.ts` — `OnDeviceRuntime` /
    `OnDeviceSession` interfaces.
  - `src/adapters/onDeviceRuntime.ts` (web / default / Jest) — `isAvailable()
    === false`, detail `"Dev build only"`, `loadSession()` rejects with a clear
    dev-build message.
  - `src/adapters/onDeviceRuntime.native.ts` (iOS/Android) — lazily
    `require('react-native-executorch')` inside try/catch, caches one
    `createLLMChatSession` (system prompt = strict JSON contract from
    `onDeviceConfig.ts`, temperature 0.2, maxNewTokens 700), reports
    availability as `"Qwen2.5 1.5B"` when the module loads. Lazy require keeps
    Expo Go from crashing at launch; it reports unavailable there.
  - `src/adapters/onDeviceConfig.ts` — model constants and the strict JSON
    prompt listing all 21 categories (typed `Record<Category, string>` so it
    cannot silently miss a category).
- **Adapter** `createOnDeviceAnalysisAdapter(runtime?)`: implements
  `AnalysisPort`; serializes requests through a promise queue (session forbids
  overlap), resets the session before/after each request, sends the user
  message, extracts JSON with `extractJsonObject` (`src/domain/extractJsonObject.ts`,
  fence/chat tolerant), validates with `parseAnalysis`, retries once with a
  corrective user message, forces `source: 'on-device'` and
  `model: ON_DEVICE_MODEL_NAME`, and wraps load/validation failures with
  friendly messages.
- **Settings**: `AppSettings` gains `onDeviceEnabled` (default `false`); saved
  and loaded via the existing AsyncStorage adapter (legacy stored payloads
  without the field load as `false`); Settings screen adds an "Enable on-device
  LLM" Switch with a dev-build/download note.
- **Engine status**: `getEngineStatuses` accepts optional on-device availability
  (`{ available, detail }`): connected with detail when available, otherwise
  `Dev build only`. Home passes runtime availability; with no native module
  (web/Expo Go/Jest) the footer shows ⚪ `On-device LLM · Dev build only`.
- **Home screen**: with a local result and `onDeviceEnabled`, show an
  **On-device scan** button (spinner/loading card while running, inline error
  on failure keeping the local result, replaces result on success with
  On-device LLM insights).
- **Tests** (fail-first): JSON extractor; adapter with fake runtime/session
  (success, JSON retry, invalid-after-retry, unavailable, load failure,
  forced source/model, reset/cleanup); engine-status on-device cases; settings
  defaults/save/storage (including legacy payload); Settings screen toggle;
  Home on-device scan success/failure/hidden.

## Consequences

- On-device tier is fully wired in architecture, settings, status, and UI, and
  safely degrades on web/Expo Go/Jest where the native module is absent.
- **Manual device verification is still required** (no Xcode/simulator/dev
  build on this machine): `npx expo run:ios|android` or `eas build --profile
  development`, first run downloads ~1.1 GB Qwen2.5 1.5B, then compare outputs
  against the Tier-1 corpus. The adapter logic is covered by unit tests with a
  fake session; native `react-native-executorch` itself is not executed in CI.
- Maintainers must keep reanimated/worklets pinned to the SDK-compatible pair
  when upgrading Expo; bumping executorch beyond 0.14 worklets support will
  relax this.
- Rejected: executorch nightly (allows worklets 0.14 but unstable); static
  import of executorch in shared code (would break web export / Expo Go);
  using the `useLLMChatSession` hook (ties inference to React lifecycle and is
  harder to unit test than the imperative session); Llama 3.2 3B as default
  (larger memory; keeps 1.5B for on-device).
