# Redflagger — phased targets. Add each target in the PLAN.md phase that first
# needs it (see AGENTS.md §4). Aggregate targets compose narrow ones.

.PHONY: install start start-web doctor typecheck lint test test-watch check \
	server-install server-test server-dev docker-build docker-up docker-down \
	server-format server-build server-check docker-build-backend docker-run-mock build-web e2e e2e-install prebuild-android apk android-clean deploy ghcr-push \
	railway-redeploy railway-smoke e2e-live require-remote-url require-playwright-url workflow-check server-check

# 8081 is taken by another local project (sightradar) on IPv6 localhost.
EXPO_PORT ?= 8082
SERVER_PORT ?= 8088
GHCR_IMAGE ?= ghcr.io/co0p/redflagger-server
GIT_SHA ?= $(shell git rev-parse HEAD)
# Match the known-good Sightradar Railway CLI deployment workflow.
RAILWAY_CLI_VERSION ?= 5.91.2

install:            ## install JS deps from the lockfile
	npm ci

start:              ## start the Expo dev server (native) on $(EXPO_PORT)
	npx expo start --port $(EXPO_PORT)

start-web:          ## start the Expo dev server (web target) on $(EXPO_PORT)
	npx expo start --web --port $(EXPO_PORT)

doctor:             ## diagnose dependency / config issues
	npx expo-doctor

typecheck:          ## typecheck with tsc
	npx tsc --noEmit

lint:               ## lint with expo lint
	npx expo lint

test:               ## run unit tests once (fail-first loop)
	npx jest

test-watch:         ## run unit tests in watch mode
	npx jest --watch

check: typecheck lint test  ## pre-commit gate: typecheck + lint + unit tests
	@echo "check: ok"

build-web:          ## export the Expo web build to dist/ with same-origin API URLs
	EXPO_PUBLIC_REMOTE_API_URL=/api npx expo export --platform web

e2e:                ## run Playwright against an already-running SUT (PLAYWRIGHT_BASE_URL defaults to localhost:8088)
	npx playwright test e2e/usecases.spec.ts

e2e-install:        ## install Playwright Chromium and its system dependencies
	npx playwright install --with-deps chromium

e2e-live: export PLAYWRIGHT_BASE_URL = $(REMOTE_API_URL)
e2e-live: require-playwright-url ## run Playwright against the deployed web app and LLM
	npx playwright test e2e/remote.spec.ts --workers=1

require-remote-url:  ## require REMOTE_API_URL for live verification
	: "$${REMOTE_API_URL:?Set REMOTE_API_URL}"

require-playwright-url: ## require PLAYWRIGHT_BASE_URL for deployed web E2E
	: "$${PLAYWRIGHT_BASE_URL:?Set PLAYWRIGHT_BASE_URL}"

workflow-check:      ## parse GitHub Actions workflow YAML files
	ruby -e 'require "yaml"; ARGV.each { |path| YAML.load_file(path) }' .github/workflows/*.yml

# Native builds (no Expo account). Requires JDK 17 + Android SDK locally.
prebuild-android:   ## generate the native Android project (CNG)
	npx expo prebuild --platform android --no-install

apk: prebuild-android  ## build an unsigned (debug-signed) APK for sideloading
	cd android && ./gradlew assembleRelease --no-daemon
	@echo "APK written to android/app/build/outputs/apk/release/"

android-clean:      ## remove the generated Android project
	rm -rf android

# Backend — Go API, standard library only in mock mode.
server-install:     ## download Go module dependencies
	cd server && go mod download

server-test:        ## run Go backend tests
	cd server && go test ./...

server-format:      ## format Go backend sources
	cd server && find . -name '*.go' -print0 | xargs -0 gofmt -w

server-build:       ## compile Go backend and smoke-test command
	cd server && go build ./...

server-check: server-build server-test ## build and test the Go backend

server-dev:         ## run Go web/API in mock mode on :$(SERVER_PORT) (build web first; SUT only)
	cd server && MODEL=none PORT=$(SERVER_PORT) WEB_DIR=../dist go run .

docker-build:       ## build the combined web app + Go API + llama.cpp image
	docker compose build

docker-build-backend: ## build the combined Expo web app + Go API image
	docker build -f server/Dockerfile -t redflagger-server .

docker-run-mock: ## run the combined web/API image in mock mode at http://localhost:8088
	docker run --rm -p 8088:8000 -e MODEL=none redflagger-server

docker-up:          ## start the combined web app + API + llama.cpp in one container (MODEL=none by default)
	docker compose up -d --build

docker-down:        ## stop and remove the compose containers
	docker compose down

# GHCR image publication (authenticate with docker login ghcr.io before running).
ghcr-push:          ## build and publish backend image to GHCR with SHA and latest tags
	docker buildx build --platform linux/amd64 --push \
		--label org.opencontainers.image.source=https://github.com/co0p/redflagger \
		--tag $(GHCR_IMAGE):$(GIT_SHA) \
		--tag $(GHCR_IMAGE):latest \
		-f server/Dockerfile .

# Railway uses the GHCR image source configured in ClickOps. Publishing alone
# does not deploy it; --from-source explicitly redeploys that configured image.
railway-redeploy:   ## redeploy the configured Railway GHCR image source
	: "$${RAILWAY_SERVICE_ID:?Set RAILWAY_SERVICE_ID}"; \
	: "$${RAILWAY_TOKEN:?Set RAILWAY_TOKEN}"; \
	npx --yes @railway/cli@$(RAILWAY_CLI_VERSION) redeploy --service="$(RAILWAY_SERVICE_ID)" --yes --from-source

railway-smoke: require-remote-url ## verify live Railway LLM health and a real analysis request
	cd server && go run ./cmd/railway-smoke --url "$(REMOTE_API_URL)"

# Legacy alias retained for local callers; CI uses explicit publish/redeploy.
deploy: railway-redeploy
