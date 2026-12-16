# ADR-0003: Clipboard paste via expo-clipboard + native paste button

- Status: accepted
- Date: 2026-12-16

## Context

Users need to copy a message from another app (Tinder, Bumble, etc.) and bring
it into Redflagger with as little friction as possible. On iOS 16+, programmatic
clipboard reads (`getStringAsync`) trigger a system paste-permission prompt,
while `UIPasteControl` (exposed by `expo-clipboard` as `ClipboardPasteButton`)
pastes without that prompt.

## Decision

- Use **`expo-clipboard`** (the Expo-maintained module) as the clipboard adapter.
- Add a **`ClipboardPort`** (`readText(): Promise<string>`) in
  `src/usecases/ports.ts`; `createClipboardAdapter()` in
  `src/adapters/clipboard.ts` wraps `Clipboard.getStringAsync()`.
- Use case `pasteFromClipboard` trims the clipboard edges (preserving internal
  line breaks); pure helper `mergePastedText(current, pasted)` fills an empty
  input or appends on a new line, leaving it unchanged when the clipboard is
  blank.
- The input screen (`src/app/index.tsx`) renders:
  - a always-available **"Paste from clipboard"** button (works in Expo Go,
    Android, web, older iOS) using `getStringAsync`,
  - a **native `ClipboardPasteButton`** only when
    `Clipboard.isPasteButtonAvailable` is true (iOS 16+ zero-permission path),
  - an inline error when the clipboard is empty/denied/unreadable, and a live
    character count.
- Add `src/testIDs.ts` as the shared testID contract for e2e and native tests.

## Consequences

- Empty/denied clipboard returns `''` on iOS 16+; the UI shows a clear message
  instead of failing silently.
- Generic Paste shows the OS permission prompt once on iOS 16+; the native
  button avoids it where available.
- Web clipboard access is browser-permission dependent.
- Pure logic is unit-tested with a fake `ClipboardPort`; the native button and
  permission flow require a manual device check.
- Rejected: calling `expo-clipboard` directly from the screen (untestable, UI
  coupled to native module); native button only (unavailable on Android/web and
  pre-iOS 16); auto-reading the clipboard on focus (surprising permission
  prompts).
