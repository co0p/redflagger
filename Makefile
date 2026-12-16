# Redflagger — phased targets. Add each target in the PLAN.md phase that first
# needs it (see AGENTS.md §4). Aggregate targets compose narrow ones.

.PHONY: install start start-web doctor typecheck lint check

install:            ## install JS deps from the lockfile
	npm ci

start:              ## start the Expo dev server (native)
	npx expo start

start-web:          ## start the Expo dev server (web target)
	npx expo start --web

doctor:             ## diagnose dependency / config issues
	npx expo-doctor

typecheck:          ## typecheck with tsc
	npx tsc --noEmit

lint:               ## lint with expo lint
	npx expo lint

check: typecheck lint  ## pre-commit gate (grows as unit tests land)
	@echo "check: ok"
