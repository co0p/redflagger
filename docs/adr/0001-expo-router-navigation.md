# ADR-0001: Use Expo Router for navigation

- Status: accepted
- Date: 2026-12-16

## Context

The app needs multi-screen navigation (home/analyze, settings) that works on
iOS, Android, and the web target (the web build powers the Docker preview and
the Playwright e2e suite). Expo SDK 58 ships Expo Router as its default,
file-based router.

## Decision

Use **Expo Router** with routes under `src/app/`, navigators defined in
`_layout.tsx` files, and typed routes enabled via `experiments.typedRoutes`.

## Consequences

- File-based routing: each file in `src/app/` is a route; `_layout.tsx` defines
  the navigator (root `Stack`).
- Automatic deep linking and web support, required later for the Docker web
  preview (Phase 6) and Playwright e2e (Phase 10).
- Typed routes catch invalid `href` values at compile time.
- Rejected: raw React Navigation (more boilerplate, no file-based routing, no
  automatic web parity), hand-rolled navigation (unnecessary complexity).
- Trade-off: routing conventions are coupled to Expo Router; keep non-route
  code (components, use cases, domain, adapters) outside `src/app/`.
