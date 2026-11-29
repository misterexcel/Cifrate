# Imagen base Debian slim (glibc) requerida por Prisma y el runtime WASM de @terminal3/t3n-sdk
FROM node:22-bookworm-slim AS builder

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

COPY package.json package-lock.json ./
COPY packages/shared/package.json packages/shared/package.json
COPY apps/api/package.json apps/api/package.json

RUN npm ci --workspace=@cifrate/shared --workspace=@cifrate/api --include-workspace-root

COPY packages/shared packages/shared
COPY apps/api apps/api

RUN npm run db:generate -w @cifrate/api \
  && npm run build -w @cifrate/shared \
  && npm run build -w @cifrate/api

FROM node:22-bookworm-slim AS runner

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends openssl ca-certificates \
  && rm -rf /var/lib/apt/lists/*

ENV NODE_ENV=production
ENV PORT=4000
ENV EVIDENCE_STORAGE_DIR=/data/evidence_blobs

COPY --from=builder /app/package.json ./package.json
COPY --from=builder /app/node_modules ./node_modules
COPY --from=builder /app/packages/shared/package.json ./packages/shared/package.json
COPY --from=builder /app/packages/shared/dist ./packages/shared/dist
COPY --from=builder /app/apps/api/package.json ./apps/api/package.json
COPY --from=builder /app/apps/api/dist ./apps/api/dist
COPY --from=builder /app/apps/api/prisma ./apps/api/prisma

RUN mkdir -p /data/evidence_blobs

EXPOSE 4000

CMD ["sh", "-c", "npx --workspace=@cifrate/api prisma migrate deploy && node apps/api/dist/server.js"]
