# Redflagger

Detect red flags in written communication (e.g. Tinder/Bumble messages): paste
text, get a risk rating, per-flag severity + confidence, and plain-language
explanations.

> Detailed implementation plan: [`PLAN.md`](PLAN.md). Development conventions
> and Makefile usage: [`AGENTS.md`](AGENTS.md).

## Requirements

- Node.js 22+
- [Expo Go](https://expo.dev/go) on a device, or an iOS/Android simulator

## Run

```bash
npm install
make start        # Expo dev server; scan the QR in Expo Go, or press i/a for a simulator
```

## Verification

```bash
make check        # pre-commit gate: typecheck + lint + unit tests
make test         # unit tests (jest)
make typecheck    # tsc --noEmit
make doctor       # expo-doctor
```
