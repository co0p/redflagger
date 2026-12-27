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

Requires Node 22.13+ and Go 1.25+. All development tasks run through the Makefile:

```bash
make install        # install JS dependencies
make start-web      # Expo web dev server
make start          # Expo Go / simulator (press a for Android, i for iOS)
make build-web      # export browser app (uses same-origin /api)
make server-install # download Go module dependencies
make server-test    # Go backend tests
make check          # typecheck + lint + unit tests
make apk            # local unsigned APK -> android/app/build/outputs/apk/release/
REDFLAGGER_ADMIN_TOKEN=admin make docker-up  # Expo web app + Go API + llama.cpp runtime (one container)
make docker-down
```

For Playwright, prepare the SUT yourself; Playwright never builds or starts a
server. In one terminal, run `make build-web`, then
`REDFLAGGER_ADMIN_TOKEN=admin make server-dev`. In another, run `make e2e`. The
default target is `http://127.0.0.1:8088`; set `PLAYWRIGHT_BASE_URL` to point at
another running SUT.

On pushes to `main`, CI checks the app and Go backend and publishes
`ghcr.io/co0p/redflagger-server`. **Railway is not configured yet**, so deploy
and live verification jobs are skipped by default. They become active only
after setting the repository variable `RAILWAY_DEPLOY_ENABLED` to `true` and
configuring the Railway service, model volume, GitHub credentials
(`REMOTE_API_TOKEN` is an issued allowlist token), and `REMOTE_API_URL`. Once
enabled, CI redeploys the GHCR image and verifies the live API and web app. See
[`server/README.md`](server/README.md) for setup.

Optional LLM tiers are configured in **Settings** (remote API URL/token, with a
**Check connection** button). The on-device tier requires a development build —
`npx expo run:android` (not Expo Go); its model downloads on first use.

Remote API access can be handed out as per-client tokens through the
admin-protected allowlist (`REDFLAGGER_ADMIN_TOKEN`):

```bash
REDFLAGGER_ADMIN_TOKEN=admin make server-dev
REDFLAGGER_ADMIN_TOKEN=admin make token-create META="alice — beta tester"
REDFLAGGER_ADMIN_TOKEN=admin make token-list
REDFLAGGER_ADMIN_TOKEN=admin make token-revoke ID=<id>
```

Tokens are stored in a flat JSON file (`TOKEN_STORE_PATH`) and entered in the
app's Settings. See [`server/README.md`](server/README.md) for the admin API,
token rules, and Railway volume setup.

Release an app update by pushing a `v*` tag (e.g. `git tag v1.0.0 && git push
origin v1.0.0`): CI builds `redflagger.apk` and attaches it to a GitHub Release.

See [`PLAN.md`](PLAN.md) for the roadmap, [`AGENTS.md`](AGENTS.md) for
conventions, [`docs/adr/`](docs/adr) for architecture decisions, and
[`server/README.md`](server/README.md) for backend/Railway deployment details.
