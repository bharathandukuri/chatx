# Build context: repository root (.) so shared/ stays alongside backend/
FROM node:22.14-alpine AS builder
WORKDIR /app/backend

COPY backend/package.json backend/package-lock.json ./
RUN npm ci

COPY shared /app/shared
COPY backend/tsconfig.json ./
COPY backend/src ./src
RUN npm run build

FROM node:22.14-alpine AS prod-deps
WORKDIR /app/backend

COPY backend/package.json backend/package-lock.json ./
RUN npm ci --omit=dev && npm cache clean --force

FROM node:22.14-alpine AS runner
ENV NODE_ENV=production
WORKDIR /app/backend

RUN mkdir -p /app/shared /app/backend/uploads/avatars /app/backend/uploads/images /app/backend/uploads/videos /app/backend/uploads/attachments /app/backend/uploads/.tmp \
  && chown -R node:node /app

COPY --chown=node:node --from=prod-deps /app/backend/node_modules ./node_modules
COPY --chown=node:node --from=builder /app/shared /app/shared
COPY --chown=node:node --from=builder /app/backend/dist ./dist
COPY --chown=node:node backend/package.json ./package.json

USER node
EXPOSE 8000

HEALTHCHECK --interval=15s --timeout=5s --start-period=20s --retries=3 \
  CMD node -e "fetch('http://127.0.0.1:' + (process.env.PORT || 8000) + '/health').then((r) => process.exit(r.ok ? 0 : 1)).catch(() => process.exit(1))"

CMD ["node", "dist/server.js"]
