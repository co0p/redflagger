# ADR-0026: Publish the APK as a GitHub Release asset for end users

- Status: active
- Date: 2026-12-18

## Context

End users should download a released version directly from the repository's
GitHub Releases page — Actions workflow artifacts require repo access and are
not an end-user installation channel. Releases must stay GitHub-only (no Expo
account, no EAS, no Play Store).

## Decision

- **`.github/workflows/release.yml`**:
  - still triggered by `workflow_dispatch` (build-only, uploads the
    `redflagger-apk` Actions artifact) and tag pushes `v*` (release).
  - builds via `make install` → `make apk`, copies the APK to
    `redflagger.apk`.
  - on `v*` tags, publishes a **GitHub Release** for the tag with
    `redflagger.apk` attached (`softprops/action-gh-release@v2`,
    `contents: write`, auto-generated release notes). No EAS/Play Store.
- **README install section for end users**: links to the latest GitHub Release
  (relative GitHub links, no hardcoded owner) to download `redflagger.apk`,
  then the Android "install unknown apps" sideload steps. Actions workflow
  steps and local build instructions move under Development only.
- Cutting a release: push a `v*` tag (e.g. `git tag v1.0.0 && git push origin v1.0.0`).

## Consequences

- Installing requires only the public GitHub Releases page; no GitHub account,
  no Actions access, no Play Store, no Expo account.
- The workflow artifact is still available for maintainers from manual runs.
- README links rely on GitHub's relative-link resolution from the repo root
  (`../../releases/latest`) since the repo URL is not hardcoded.
