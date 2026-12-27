# ADR-0027: Deploy the Railway backend from GHCR with a separate model volume

- Status: active
- Date: 2026-12-20

## Context

The Tier 3 API, its llama.cpp runtime, and the Expo web app need to run on
Railway without requiring a second application service.
Railway infrastructure belongs to the owner and will be created/configured
manually (ClickOps). Sightradar's deployment pattern in
`/Users/juliangodesa/repositories/sightradar` is a useful precedent: ClickOps
selects a GHCR image as the service source; CI publishes an immutable commit-SHA
tag and a mutable `latest` tag, then explicitly asks Railway to redeploy from
that configured source. Publishing alone does not deploy the new image.

GGUF models are large, change independently of backend code, and should not make
every backend image build and pull carry model data. The backend runs a CPU LLM
runtime and reads a GGUF path from `MODEL`. Railway volumes are runtime mounts,
so the model must be put on the volume separately from the Docker image.

## Decision

- **Build and publish the combined web/backend Docker image to GHCR.** GitHub
  Actions builds `server/Dockerfile` from the repository root and publishes
  `ghcr.io/co0p/redflagger-server` with both an immutable commit-SHA tag and
  `latest` on pushes to `main`. CI authenticates to GHCR using its built-in
  `GITHUB_TOKEN` with `packages: write`. Local publishing uses a GitHub PAT with
  `write:packages`. Railway redeployment is separately gated until its ClickOps
  service and credentials are configured (ADR-0028).
- **Explicitly redeploy the configured Railway image source.** In Railway's UI,
  the owner creates the project and backend service, selects
  `ghcr.io/co0p/redflagger-server:latest` as the image source, and configures
  `/health` as the health check. The combined image also serves the Expo web app
  at `/` and same-origin browser API endpoints under `/api`. After publishing,
  GitHub Actions invokes the pinned Railway CLI to redeploy the service with `--from-source`, using
  `RAILWAY_TOKEN` and `RAILWAY_SERVICE_ID` secrets. Keep a concurrency group so
  deploys do not overlap. Local Make targets provide the equivalent publish
  and redeploy sequence. Publishing an image by itself does not deploy it.
  Configure Railway registry credentials if the GHCR package is private; do
  not share the CI publish token with Railway.
- **Keep the GGUF outside the image.** The owner creates and mounts a persistent
  Railway volume at `/models` and places the chosen GGUF there. For the initial
  setup, download the model locally and use `railway volume files upload`
  (or `railway volume browse`) to put it on the correct volume; the Railway CLI
  can also manage volume files later. Configure `MODEL=/models/<model-file>`
  and `MODEL_NAME`. Keep the model/runtime choice configurable through the
  existing environment variables. Do not enable real LLM mode until the volume
  contains the file and the service has sufficient memory; `MODEL=none` remains
  available for initial health and API checks.
- **Configure the service in ClickOps.** The owner sets the service image,
  volume mount, `PORT` handling, model variables, `REDFLAGGER_ADMIN_TOKEN`,
  `TOKEN_STORE_PATH` on a persistent volume, health check path `/health`,
  public domain, and resource sizing in Railway. ClickOps is the source of truth for Railway project,
  service, volume, secrets, and domain configuration; CI only publishes the
  image and requests redeployment of the configured service. Deployment
  verification checks the Railway deployment, `/health`, and the app's remote
  connection check.
- **Keep the local Compose topology close to Railway.** Build the same
  combined web/backend Dockerfile locally and mount the local model directory at
  `/models`; set the local `MODEL` path to the same in-container path used on
  Railway. Local Compose builds the image locally; CI builds and publishes that
  Dockerfile's image to GHCR for Railway. The Go API supervises the packaged,
  llama.cpp `llama-server` process for local GGUF inference (ADR-0029).

## Consequences

- Railway runs the GHCR image built from the same combined Dockerfile used by
  local Compose. The image layers the digest-pinned official llama.cpp server
  runtime, Go binary, and Expo web export. Code changes do not require
  transferring the model again. CI makes deployment explicit by publishing and
  then requesting a Railway redeploy; GitHub must hold a Railway project token
  and service ID.
- The model volume persists across image updates and can be changed
  independently, but the owner must provision it, upload/populate it, and keep
  `MODEL`/`MODEL_NAME` aligned. Image rollback does not roll back model files.
- Services with volumes cannot use replicas, and Railway documents downtime
  during redeployment for volume-backed services. This is acceptable for the
  current low-traffic deployment; revisit the architecture if availability or
  scale requirements change.
- Real inference requires a CPU-compatible model/runtime and enough Railway RAM;
  the model is not present in mock deployments by default. GHCR package access
  must be configured correctly when the package is private.
- ClickOps avoids coupling CI to Railway's project/service setup, but settings
  can drift and initial provisioning/model upload are not reproducible from
  this repository. Record the dashboard setup and volume-upload steps in
  `server/README.md` when implementing this decision.
- Rejected: Railway builds directly from the Git repository (duplicates the
  build responsibility and bypasses the requested GHCR artifact); baking the
  GGUF into the image (very large images and repeated model transfers); a
  separate model-serving service (unneeded network/service boundary for the
  current single-backend architecture); Railway image auto-updates as the
  deploy trigger (publishing and redeploying explicitly in one CI workflow is
  easier to trace and verify); CI-managed Railway provisioning (contrary to the
  owner's ClickOps boundary).

## References

- [Railway image auto-updates](https://docs.railway.com/deployments/image-auto-updates)
- [Railway private registries](https://docs.railway.com/builds/private-registries)
- [Railway volume CLI](https://docs.railway.com/cli/volume)
- Sightradar deployment precedent: `docs/ADR-003-ci-deployment.md`,
  `.github/workflows/ci.yml`, and `Makefile` in the sibling repository.
