# Build context: repository root (.) so Vite can resolve shared/attachment-rules.mjs
FROM node:22.14-alpine AS builder
WORKDIR /app/client

COPY client/package.json client/package-lock.json ./
RUN npm ci

COPY shared /app/shared
COPY client/ ./

ARG VITE_BACKEND_URL=/api
ENV VITE_BACKEND_URL=${VITE_BACKEND_URL}

RUN npm run build

FROM nginx:1.27-alpine AS runner

COPY --from=builder /app/client/dist /usr/share/nginx/html
COPY client/nginx.conf /etc/nginx/conf.d/default.conf

EXPOSE 80

HEALTHCHECK --interval=15s --timeout=5s --start-period=10s --retries=3 \
  CMD wget -qO- http://127.0.0.1/healthz >/dev/null || exit 1

CMD ["nginx", "-g", "daemon off;"]
