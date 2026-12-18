# Redflagger

Redflagger helps you spot red flags in written communication. Paste a message
from a dating app or chat, and get a risk rating plus each flag's severity,
confidence score, and plain-language explanation. Every flag can be expanded
for examples and practical "how to protect yourself" advice, with a 21-category
red-flags guide built in.

Local rules always run on-device. Optional tiers add an on-device LLM
(Qwen2.5 1.5B) and a remote LLM server; merged results show what each tier did
and which one is connected. Redflagger is educational guidance, not
professional safety, psychological, or legal advice.

## Install on Android (unsigned APK)

1. Go to **GitHub → Actions → Build release APK artifact** and click **Run
   workflow** (or push a `v*` tag).
2. Open the completed run, download the **`redflagger-apk`** artifact, and
   unzip it to get `redflagger.apk`.
3. On your Android 8+ phone, allow **Install unknown apps** for the app you use
   to open files, then tap the APK to install it.

The APK is debug-signed for sideloading — there is no Play Store listing and no
Expo account required. To build it yourself (JDK 17 + Android SDK):

```bash
make install
make apk     # -> android/app/build/outputs/apk/release/*.apk
```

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
make docker-up     # web preview + backend via Docker Compose
make docker-down
```

Optional LLM tiers are configured in **Settings** (remote API URL/token, with a
**Check connection** button). The on-device tier requires a development build —
`npx expo run:android` (not Expo Go); its model downloads on first use.

See [`PLAN.md`](PLAN.md) for the roadmap, [`AGENTS.md`](AGENTS.md) for
conventions, [`docs/adr/`](docs/adr) for architecture decisions, and
[`server/README.md`](server/README.md) for backend/Railway deployment details.
