# Build the API as a static Go binary, then layer it with the official llama.cpp
# CPU server image. Model weights are provided by the runtime /models mount.
ARG LLAMA_CPP_IMAGE=ghcr.io/ggml-org/llama.cpp:server@sha256:ab99642c0973d2fd4ba23b8ebfd3431b68f3008fcb2ba0273ef26958828b7131

FROM --platform=$BUILDPLATFORM node:22-slim AS web
WORKDIR /web-src
COPY package.json package-lock.json ./
RUN npm ci --no-audit --no-fund
COPY . .
ARG EXPO_PUBLIC_REMOTE_API_URL=/api
ENV EXPO_PUBLIC_REMOTE_API_URL=${EXPO_PUBLIC_REMOTE_API_URL}
RUN npx expo export --platform web

FROM --platform=$BUILDPLATFORM golang:1.25-alpine AS build
ARG TARGETOS
ARG TARGETARCH
WORKDIR /src
COPY server/go.mod ./go.mod
COPY server/*.go ./
RUN CGO_ENABLED=0 GOOS=${TARGETOS:-linux} GOARCH=${TARGETARCH:-amd64} \
    go build -trimpath -ldflags="-s -w" -o /out/redflagger .

FROM ${LLAMA_CPP_IMAGE} AS runtime
USER root
COPY --from=build /out/redflagger /usr/local/bin/redflagger
COPY --from=web /web-src/dist /app/web
ENV MODEL=none PORT=8000 LLAMA_SERVER_BINARY=/app/llama-server WEB_DIR=/app/web TOKEN_STORE_PATH=/data/tokens.json
HEALTHCHECK NONE
EXPOSE 8000
ENTRYPOINT ["/usr/local/bin/redflagger"]
