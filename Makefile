# Redflagger — phased targets. Add each target in the PLAN.md phase that first
# needs it (see AGENTS.md §4). Aggregate targets compose narrow ones.

.PHONY: install start start-web doctor typecheck lint test test-watch check \
	server-install server-test server-dev docker-build docker-up docker-down \
	build-web e2e prebuild-android apk android-clean deploy

# 8081 is taken by another local project (sightradar) on IPv6 localhost.
EXPO_PORT ?= 8082
SERVER_PORT ?= 8088
RAILWAY_SERVICE ?= server
# Pinned: v5.3.0 broke project-token auth in CI; fixed in 5.4.2 (ADR-0020).
RAILWAY_CLI_VERSION ?= 5.4.2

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

build-web:          ## export the Expo web build to dist/
	npx expo export --platform web

e2e: build-web      ## run the Playwright e2e suite against the web build
	npx playwright test

# Native builds (no Expo account). Requires JDK 17 + Android SDK locally.
prebuild-android:   ## generate the native Android project (CNG)
	npx expo prebuild --platform android --no-install

apk: prebuild-android  ## build an unsigned (debug-signed) APK for sideloading
	cd android && ./gradlew assembleRelease --no-daemon
	@echo "APK written to android/app/build/outputs/apk/release/"

android-clean:      ## remove the generated Android project
	rm -rf android

# Backend (Phase 5+) — mock mode, no llama-cpp-python needed locally.
server-install:     ## create server/.venv (Python 3.11 via uv) + dev deps
	[ -d server/.venv ] || uv venv server/.venv --python 3.11
	uv pip install --python server/.venv/bin/python -r server/requirements-dev.txt

server-test:        ## run the backend pytest suite
	cd server && .venv/bin/python -m pytest -q

server-dev:         ## run the FastAPI backend locally in mock mode on :$(SERVER_PORT)
	cd server && MODEL=none .venv/bin/python -m uvicorn main:app --host 127.0.0.1 --port $(SERVER_PORT) --reload

docker-build:       ## build the compose web preview + backend images
	docker compose build

docker-up:          ## start web preview + backend in the background (MODEL=none mock by default)
	docker compose up -d --build

docker-down:        ## stop and remove the compose containers
	docker compose down

# Railway — CLI pinned to RAILWAY_CLI_VERSION (5.4.2 fixed the v5.3.0 auth regression).
deploy:             ## deploy the backend to Railway (needs railway login or RAILWAY_TOKEN)
	cd server && npx --yes @railway/cli@$(RAILWAY_CLI_VERSION) up --service="$(RAILWAY_SERVICE)"
