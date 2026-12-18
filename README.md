<p align="center">
  <img src="assets/logo.png" width="96" height="96" alt="Redflagger logo" />
</p>
<h1 align="center">Redflagger</h1>
<p align="center"><strong>Read between the lines.</strong></p>

<p align="center">
  <img src="screenshot.png" width="360" alt="Redflagger screenshot showing a severe risk rating, result insights, and a love-bombing flag" />
</p>

Redflagger helps you spot red flags in written communication. Paste a message
from a dating app or chat, and get a risk rating plus each flag's severity,
confidence score, and plain-language explanation. Every flag can be expanded
for examples and practical "how to protect yourself" advice, with a 21-category
red-flags guide built in.

Local rules always run on-device. Optional tiers add an on-device LLM
(Qwen2.5 1.5B) and a remote LLM server; merged results show what each tier did
and which one is connected. Redflagger is educational guidance, not
professional safety, psychological, or legal advice.

## Install on Android

1. Open the [latest release](../../releases/latest) and download
   **`redflagger.apk`**.
2. On your Android 8+ phone, open the downloaded APK. If prompted, allow
   **Install unknown apps** for your browser or file manager.
3. Install and open Redflagger.

No Play Store or account is needed. The APK is debug-signed for sideloading.

## Development

Requires Node 22+; backend commands use [`uv`](https://docs.astral.sh/uv/)
(Python 3.11 is fetched automatically). All tasks run through the Makefile:

```bash
make install       # install JS dependencies
make start-web     # web preview (http://localhost:8082)
make start         # Expo Go / simulator (press a for Android, i for iOS)
make server-install && make server-dev  # mock backend on :8088 (/health, /analyze)
make check         # typecheck + lint + unit tests
make e2e           # Playwright happy-path e2e (web build)
make server-test   # backend pytest
make apk           # local unsigned APK -> android/app/build/outputs/apk/release/
make docker-up     # web preview + backend via Docker Compose
make docker-down
```

Optional LLM tiers are configured in **Settings** (remote API URL/token, with a
**Check connection** button). The on-device tier requires a development build —
`npx expo run:android` (not Expo Go); its model downloads on first use.

Release an app update by pushing a `v*` tag (e.g. `git tag v1.0.0 && git push
origin v1.0.0`): CI builds `redflagger.apk` and attaches it to a GitHub Release.

See [`PLAN.md`](PLAN.md) for the roadmap, [`AGENTS.md`](AGENTS.md) for
conventions, [`docs/adr/`](docs/adr) for architecture decisions, and
[`server/README.md`](server/README.md) for backend/Railway deployment details.
