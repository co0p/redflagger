# ADR-0025: Frontend architecture alignment (config boundary + connection-check use case)

- Status: active
- Date: 2026-12-18

## Context

Audit of `src/` against AGENTS.md §3 (domain ← use cases ← adapters/screens)
found the layering largely intact — domain has no Expo/RN/network imports, use
cases depend only on domain + ports, components import no adapters/use cases —
with two violations:

1. `src/adapters/remoteHealth.ts` imported `DEFAULT_REMOTE_API_URL` from
   `src/usecases/settings.ts` (adapter depending on a use-case module).
2. `src/app/settings.tsx` interpreted health-check responses (model/mode, HTTP
   401, HTTP status, thrown errors) inside the screen instead of a use case.

## Decision

- Add **`src/config.ts`** with build-time config (`DEFAULT_REMOTE_API_URL`,
  reading `EXPO_PUBLIC_REMOTE_API_URL`). `usecases/settings.ts` and
  `adapters/remoteHealth.ts` both import it — no adapter → use-case edge.
- Add use case **`src/usecases/checkRemoteConnection.ts`** depending on
  `RemoteHealthPort` and returning a structured result
  (`connected` + model/mode detail, `unauthorized`, `http` + status,
  `unreachable`). The Settings screen injects the adapter (edge composition)
  and only maps the result to display copy.
- Everything else stays as-is: screens are the composition edge (create concrete
  adapters for `analyzeWithTiers`, `pasteFromClipboard`, ticker); use cases keep
  ports; presentational components remain free of adapters/use cases.

## Consequences

- Dependency direction is clean: config is shared inward, adapters no longer
  import use-case modules, and connection diagnostics are unit-testable without
  rendering the screen.
- Small extra files (`config.ts`, `checkRemoteConnection.ts`) and a test for the
  new use case; no behavior change.
- Rejected: keeping the constant in a use case (adapter → use-case import);
  putting connection-status logic in a component helper (still untestable
  without UI); introducing a DI container (overkill for one composition edge).
