# Redflagger — phased targets. Add each target in the PLAN.md phase that first
# needs it (see AGENTS.md §4). Aggregate targets compose narrow ones.

.PHONY: install start doctor typecheck check

install:          ## install JS deps from the lockfile
	npm ci

start:            ## start the Expo dev server
	npx expo start

doctor:           ## diagnose dependency / config issues
	npx expo-doctor

typecheck:        ## typecheck with tsc
	npx tsc --noEmit

check: typecheck  ## pre-commit gate (grows as lint + unit tests land)
	@echo "check: ok"
