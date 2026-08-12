# syntax=docker/dockerfile:1
# Build context is the REPO ROOT, not backend/ — npm workspaces resolve against the root
# manifests, and the backend's tsc program pulls in common/.

FROM node:22-bookworm-slim AS build
WORKDIR /app
# Manifests first, so a source-only change does not re-run npm ci. All three are required:
# npm ci validates the lockfile against every workspace declared in the root package.json.
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci
COPY common/ common/
COPY backend/ backend/
RUN npm run build:backend
# The build can exit 0 having emitted nothing. Assert the artifact, not the exit code.
RUN test -f backend/dist/main.js

FROM node:22-bookworm-slim AS runtime
ENV NODE_ENV=production
WORKDIR /app
COPY package.json package-lock.json ./
COPY backend/package.json backend/
COPY frontend/package.json frontend/
RUN npm ci --omit=dev && npm cache clean --force
COPY --from=build /app/backend/dist backend/dist
# common/ is declaration-only, so nothing survives compilation to import at runtime.
# If that ever changes, the build stage above fails first — which is the point.
WORKDIR /app/backend
EXPOSE 3000
# CWD must be /app/backend: app.module.ts resolves `../.env.${NODE_ENV}` against it. No env
# file ships in the image; the variables come from compose, and Joi validates process.env.
CMD ["node", "dist/main"]
