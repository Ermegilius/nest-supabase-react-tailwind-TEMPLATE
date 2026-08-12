# syntax=docker/dockerfile:1
# check=skip=SecretsUsedInArgOrEnv
# The skip is deliberate and scoped to this file. Every VITE_* value is compiled into the
# browser bundle and is therefore public by construction — the publishable key included. A
# real secret must never be passed to this stage, and the backend Dockerfile carries no such
# skip. If a build arg here ever stops being world-readable, remove this line first.
#
# Build context is the REPO ROOT. Debian rather than alpine on purpose: the Vite toolchain
# pulls native binaries (rollup, esbuild, tailwind-oxide) and the musl variants are the
# documented failure of this stage.

FROM node:22-bookworm-slim AS build
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci
COPY common/ common/
COPY frontend/ frontend/

# VITE_* are compiled INTO the bundle — they are build inputs, not runtime configuration.
# Verified 2026-08-12: a value passed through the environment at build time appears verbatim
# in dist/assets. Changing them later requires rebuilding the image, not restarting it.
# VITE_API_URL defaults to a same-origin path so nginx proxies it and no host is baked in.
ARG VITE_API_URL=/api
ARG VITE_SUPABASE_URL
ARG VITE_SUPABASE_PUBLISHABLE_KEY
ENV VITE_API_URL=$VITE_API_URL \
    VITE_SUPABASE_URL=$VITE_SUPABASE_URL \
    VITE_SUPABASE_PUBLISHABLE_KEY=$VITE_SUPABASE_PUBLISHABLE_KEY
# Guard the build, not the compose invocation. An unset build arg arrives as an EMPTY STRING
# and the build would otherwise succeed, shipping a bundle whose Supabase client is configured
# with nothing. Checking here keeps `docker compose ps|logs` usable without these variables.
RUN test -n "$VITE_SUPABASE_URL" || { echo "VITE_SUPABASE_URL must be set at build time" >&2; exit 1; }
RUN test -n "$VITE_SUPABASE_PUBLISHABLE_KEY" || { echo "VITE_SUPABASE_PUBLISHABLE_KEY must be set at build time" >&2; exit 1; }
RUN npm run build:frontend
RUN test -f frontend/dist/index.html

FROM nginx:alpine AS runtime
COPY frontend/nginx.conf /etc/nginx/conf.d/default.conf
COPY --from=build /app/frontend/dist /usr/share/nginx/html
EXPOSE 80
