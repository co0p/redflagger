# ADR-0021: Release only as a GitHub Actions artifact (remove EAS / Play Store path)

- Status: accepted
- Date: 2026-12-18
- Supersedes: EAS/Play-Store parts of ADR-0017, ADR-0018 §1, ADR-0019's
  "keep eas.json for optional store builds"

## Context

The product owner does not want an Expo account and does not want Play Store
integration. Releases should be produced by GitHub Actions and downloaded as
build artifacts.

## Decision

- **Delete `eas.json`** and remove all EAS targets from the Makefile
  (`build-dev`, `build-preview`, `build-prod`), plus the `aab` target (Play
  Store bundle format).
- **Keep the no-account Gradle APK path**: `make prebuild-android`, `make apk`,
  `make android-clean`.
- **`.github/workflows/release.yml`** (on `workflow_dispatch` and `v*` tags):
  builds the unsigned (debug-signed) APK with Gradle and uploads it with
  `actions/upload-artifact@v4` (`redflagger-apk`). No GitHub Release step, no
  Play Store upload, no store signing.
- Remove Play Store / EAS references from README, AGENTS.md and PLAN.md;
  `android.package` / `ios.bundleIdentifier` stay (needed for native builds).

## Consequences

- No Expo account, no Google Play Console, no run-time signing keys in CI.
- Releases are downloadable from the workflow run's **Artifacts** section;
  distribution elsewhere (e.g. sharing the APK, sideloading) is manual.
- A future store release (if ever wanted) is a new ADR with real signing
  (keystore / Play Console / Apple Developer account).
- Rejected: keeping EAS as an optional path (user explicitly wants it gone).
