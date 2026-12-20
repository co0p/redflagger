# ADR-0007: Use prebuilt llama-cpp-python CPU wheels in the Docker build (historical)

- Status: inactive
- Date: 2026-12-16

## Context

Building the real backend image (`INSTALL_LLM=1`) failed while compiling
`llama-cpp-python` from source: BuildKit crashed with an EOF RPC error under
this machine's Colima VM (2 CPUs / 2 GB RAM). PyPI's latest
`llama-cpp-python` (0.3.38) is source-only, but the project's official CPU wheel
index publishes prebuilt `cp311` wheels for `linux_aarch64` up to **0.3.19**
(and manylinux x86_64 equivalents), which supports the GGUF/Qwen2.5 models we
use.

## Decision

- Pin `llama-cpp-python==0.3.19` in `server/requirements.txt` so the Docker
  builder can resolve a binary wheel deterministically.
- In `server/Dockerfile` builder stage, install with
  `pip install --prefer-binary --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cpu -r requirements.txt`.
  If no wheel exists for the target platform/version, fall back to installing
  `build-essential cmake` and compiling from source.
- Keep the `libgomp1` runtime dependency when `INSTALL_LLM=1`; mock-only builds
  (`INSTALL_LLM=0`) stay light and skip all of this.
- Do **not** restart Colima with more RAM — that would stop the user's other
  long-running containers (dot-app, postgres).

## Consequences

- Real Docker builds are fast and reliable on arm64 and amd64 with 2 GB.
- `llama-cpp-python` is pinned slightly behind PyPI latest; bump the pin when
  newer prebuilt wheels are published (or rely on the source fallback, which
  needs build tools/RAM).
- Rejected: keeping source compilation in the default path (OOM here);
  `--prefer-binary` without a pin (pip still picks newer source-only releases);
  changing the user's Docker VM resources.
