# syntax=docker/dockerfile:1

FROM python:3.11-slim AS base
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1
WORKDIR /app

FROM base AS builder
ARG INSTALL_LLM=1
COPY requirements-core.txt requirements.txt ./
RUN pip install --no-cache-dir --prefix=/install -r requirements-core.txt \
    && if [ "$INSTALL_LLM" = "1" ]; then \
         pip install --no-cache-dir --prefix=/install --prefer-binary \
           --extra-index-url https://abetlen.github.io/llama-cpp-python/whl/cpu \
           -r requirements.txt \
         || (apt-get update \
             && apt-get install -y --no-install-recommends build-essential cmake \
             && rm -rf /var/lib/apt/lists/* \
             && pip install --no-cache-dir --prefix=/install -r requirements.txt); \
       fi

FROM base AS runtime
ARG INSTALL_LLM=1
RUN if [ "$INSTALL_LLM" = "1" ]; then \
      apt-get update \
      && apt-get install -y --no-install-recommends libgomp1 \
      && rm -rf /var/lib/apt/lists/*; \
    fi
COPY --from=builder /install /usr/local
COPY domain ./domain
COPY usecases ./usecases
COPY adapters ./adapters
COPY *.py ./
ENV MODEL=none
EXPOSE 8000
CMD ["sh", "-c", "uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000}"]
