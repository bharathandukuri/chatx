# ChatX

Real-time chat app built with React, Vite, Express, Socket.IO, MongoDB, and Redis.

## Production (Docker)

```bash
cp .env.example .env
# Edit .env with strong secrets and your SMTP credentials
docker compose up -d --build
```

Open `http://localhost` (or your configured `APP_PORT`).

## Local Development

```bash
docker compose -f docker-compose.dev.yml up -d
cp backend/.env.example backend/.env
cp client/.env.example client/.env

cd backend && npm ci && npm run dev
cd client && npm ci && npm run dev
```

Local services:
- Client: `http://localhost:5173`
- Backend API: `http://localhost:8000`
- Mailpit UI: `http://localhost:8025`

## Tests

```bash
cd backend && npm test
cd client && npm test && npm run test:e2e
```
