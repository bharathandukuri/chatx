# ChatX

Real-time messaging web application built with React, Tailwind v4, shadcn/ui, Express, Socket.IO, and MongoDB.

## Local Development Setup

1. Configure backend environment (`backend/.env.example` -> `backend/.env`):
   - Set `PORT=8000`
   - Set `BASE_PATH=/api`
   - Set `MONGO_URI` (use a `-test` database such as `mongodb://127.0.0.1:27017/chatx-test` when running tests or seeding demo data)
2. Configure client environment (`client/.env.example` -> `client/.env`):
   - Keep `VITE_BACKEND_URL=/api` and `VITE_PROXY_TARGET=http://localhost:8000`
3. Start MongoDB and Mailpit (`docker compose up -d` starts MongoDB on `127.0.0.1:27017` plus Mailpit SMTP on `127.0.0.1:1025` and web UI on `http://127.0.0.1:8025`, with no credentials needed), then configure email in `backend/.env`:
   - `SMTP_HOST=127.0.0.1`, `SMTP_PORT=1025`, `SMTP_SECURE=false`, leaving `SMTP_USER` and `SMTP_PASS` blank (if `SMTP_HOST` is omitted in development, ChatX uses a `[DEV ONLY]` console log transport).
   - Verify delivery anytime via `cd backend && npm run email:test -- test@example.com` and open `http://127.0.0.1:8025` to inspect messages.
4. Start the backend and client:
   ```bash
   cd backend && npm run dev
   cd client && npm run dev
   ```

See [DEPLOY.md](./DEPLOY.md) for production nginx configuration and MongoDB index management.

## Local Demo Seed & Visual Captures (Test DB Only)

`backend/scripts/seed-demo.ts` **refuses to run** unless the configured `MONGO_URI` database name ends in `-test`.

```bash
cd backend
MONGO_URI=mongodb://127.0.0.1:27017/chatx-test npm run seed:demo
```

Seeded local-only demo accounts (all verified, shared password `DemoPass123!`):

| User | Email | Username | Presence in Seed |
| :--- | :--- | :--- | :--- |
| Alice Mercer | `alice@chatx.local` | `@alice` | Online |
| Bob Rivera | `bob@chatx.local` | `@bob` | Online |
| Carol Chen | `carol@chatx.local` | `@carol` | Offline (2h ago) |
| Dave Patel | `dave@chatx.local` | `@dave` | Offline (3d ago) |

The seed populates:
- `Alice <-> Bob` DM with 60+ messages spanning multiple days, replies, emoji reactions, edited & deleted messages, image/video/audio/PDF/ZIP attachments
- `Design & Engineering` group with a `"Deleted user"` historical sender, reply quote, and unread count
- `Alice <-> Carol` DM with unread messages
- `Release Updates` group (`66f000000000000000000105`, used as muted conversation)
- `Alice <-> Dave` DM archived for Alice with a deleted last message

### Capturing Screenshots

With backend (connected to the `-test` DB) and client running:

```bash
cd client
npm run screenshots
```

Screenshots are saved into a git-ignored directory (`client/screenshots/`) across desktop (`1440x900`) and mobile (`390x844`) viewports in both light and dark themes.
