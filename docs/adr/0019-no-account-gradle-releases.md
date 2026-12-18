# ADR-0019: No-account Gradle release builds (drop EAS from the default path)

- Status: accepted
- Date: 2026-12-18
- Supersedes: ADR-0018 §1 (EAS-based release workflow)

## Context

The EAS cloud build requires an Expo account and an `EXPO_TOKEN` secret, which
the product owner does not want. Only `eas build` (cloud) needs an account —
`expo prebuild`, `expo export`, the dev server, tests, and Docker are all
account-free.

## Decision

- Build the **internal/unsigned Android APK in CI with Gradle** (no Expo
  account):
  - `npx expo prebuild --platform android --no-install` (Continuous Native
    Generation; `android/` stays gitignored).
  - `./gradlew assembleRelease` — Expo's generated project signs `release` with
    the **debug keystore** (`signingConfig signingConfigs.debug`), producing an
    installable, non-store APK (verified against the generated `build.gradle`).
  - CI: `actions/setup-node` + `actions/setup-java` (Temurin 17) +
    `android-actions/setup-android` (NDK + CMake for the native deps:
    reanimated, worklets, execuTorch), then publish the APK with
    `softprops/action-gh-release`.
- Keep `eas.json` + `make build-*` targets for the **future store-signed
  path** (AAB / Play, iOS via Apple Developer), but they are optional and off
  the default release flow.
- Local equivalent (no account): `npx expo prebuild -p android` then
  `cd android && ./gradlew assembleRelease`.

## Consequences

- No Expo account/`EXPO_TOKEN` needed for releases.
- CI Android builds compile native modules (reanimated/worklets/execuTorch), so
  the first run is slower than EAS and may need minor NDK/SDK tuning; the
  version pins below are a reasonable starting point for SDK 58 / RN 0.88.
- iOS releases still require an Apple Developer account (unrelated to Expo).
- Rejected: keeping EAS in the default path; baking in `EXPO_TOKEN`.
