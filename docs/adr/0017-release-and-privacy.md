# ADR-0017: Release configuration and privacy posture

- Status: inactive
- Date: 2026-12-17

## Context

Phase 11 prepares the app for cloud builds and store release, and must state
clearly how user text is handled, given the three-tier architecture (local
rules, on-device LLM, remote server LLM).

## Decision

- **App identifiers** (`app.json`): iOS `bundleIdentifier` and Android
  `package` set to `com.redflagger.app` (needed for EAS builds); display name
  "Redflagger"; existing template icons/splash reused as-is for now (regenerate
  branded assets later).
- **`eas.json`**: standard `development` (`developmentClient: true`,
  `distribution: "internal"`, iOS `simulator: true`), `preview`
  (`distribution: "internal"`), and `production` (`autoIncrement: true`)
  profiles. Makefile targets `build-dev`, `build-preview`, `build-prod` invoke
  `npx eas-cli@latest build --profile <name>`.
- **Privacy & disclaimer** (README + Settings screen + Guide screen):
  - Tier 1 rules and Tier 2 on-device analysis never leave the device.
  - Tier 3 remote analysis sends the pasted text to the configured server; it
    is opt-out (default on but only runs when the server is reachable).
  - Redflagger provides automated, educational guidance only — it is **not**
    professional safety, psychological, or legal advice.
- **README** finalized with full run instructions (app, backend, Docker,
  Railway deploy pointer to `server/README.md`) and the privacy/disclaimer
  section.

## Consequences

- `eas build` works out of the box for development/preview/production once the
  user is logged in (`npx eas-cli@latest login`); no credentials are committed.
- Remote analysis is transparent to users; the in-app disclaimer and Settings
  note make the data flow explicit.
- Rejected: committing build credentials/signing keys; generating branded icons
  now (deferred polish); adding a full legal policy (out of scope for an MVP —
  a short disclaimer suffices, and a real privacy policy should precede any
  store submission).
