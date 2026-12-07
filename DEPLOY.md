# ChatX Deployment Guide (Single-Origin EC2 + Nginx)

ChatX is designed to deploy on a **single AWS EC2 instance** serving both the React SPA and the Express + Socket.IO backend from **one shared HTTPS origin** behind nginx.

## Why Single-Origin Architecture Matters

- The `refreshToken` cookie is set with `httpOnly: true`, `SameSite=Lax`, `Secure` (in `NODE_ENV=production`), and `path: /api/auth` (scoped strictly to auth endpoints).
- The `accessToken` is kept strictly **in memory** inside the SPA (never stored in `localStorage` or `document.cookie`), and restored on page load via `POST /api/auth/refresh`.
- Serving the frontend (`/`), REST API (`/api/`), WebSockets (`/socket.io/`), and local media (`/uploads/`) under the **same origin** eliminates third-party cookie blocking in modern browsers (`SameSite=Lax` works everywhere without `SameSite=None` or cross-site preflight overhead).

## Runtime & Deployment Layout (Node >= 22.12.0 & `shared/`)

- **Minimum Node.js version:** **`22.12.0`** or newer (declared under `"engines"` in both `backend/package.json` and `client/package.json`). Node `22.12+` supports unflagged native CommonJS `require()` of ESM `.mjs` modules so the compiled backend loads `<repo>/shared/attachment-rules.mjs` directly.
- **Required EC2 directory layout:** When copying release artifacts onto EC2, **always copy `shared/` as a sibling next to `backend/`** (never deploy `backend/dist` alone without `shared/`):
  ```text
  /opt/chatx/
  ├── backend/          # dist/, package.json, package-lock.json, node_modules/, .env
  └── shared/           # MUST sit alongside backend/ (contains attachment-rules.mjs)
  /var/www/chatx/dist/  # Built client static files served by nginx (includes emoji/en/)
  ```
- **Example deploy copy steps:**
  ```bash
  # Build artifacts cleanly
  cd client && npm ci && npm run build
  cd ../backend && npm ci && npm run build

  # Copy to server preserving sibling shared/ directory
  rsync -az --delete backend/dist backend/package.json backend/package-lock.json user@ec2:/opt/chatx/backend/
  rsync -az --delete shared/ user@ec2:/opt/chatx/shared/
  rsync -az --delete client/dist/ user@ec2:/var/www/chatx/dist/
  ```
- **Startup fail-fast check:** `backend/src/config/attachment-rules.ts` (`dist/config/attachment-rules.js`) resolves `../../../shared/attachment-rules.mjs`, and `startServer()` explicitly verifies the module and exports at boot so missing `shared/` or an unsupported Node version fails immediately with a clear error message.

## Local Setup

1. Copy `client/.env.example` to `client/.env`:
   ```bash
   cp client/.env.example client/.env
   ```
2. Keep `VITE_BACKEND_URL=/api` in `client/.env` (and set `VITE_PROXY_TARGET` to match your backend `PORT`, defaulting to `http://localhost:8000`).
3. Restart the Vite dev server (`npm run dev` in `client/`) after changing `client/.env` so Vite picks up the updated environment variables.
4. Run the backend with `BASE_PATH=/api` set in `backend/.env` (so Express mounts API routes under `/api` and refresh cookies scope cleanly to `Path=/api/auth`).

## Development Setup (Matches Production)

- In `client/.env`:
  ```env
  VITE_BACKEND_URL=/api
  VITE_PROXY_TARGET=http://localhost:8000
  ```
- Vite's dev server proxies `/api`, `/socket.io` (`ws: true`), and `/uploads` to `http://localhost:8000`, mirroring nginx single-origin routing. Self-hosted Emojibase English data files (`data.json` and `messages.json`) are synced into `client/public/emoji/en/` automatically before `dev` and `build` and served on the same origin under `/emoji/en/`.
- `backend` mounts all API routes strictly under `${BASE_PATH}` (`/api`), along with `/health` and `/uploads`. When proxying `/api` to Express, **keep the `/api` prefix intact** so `Path=/api/auth` matches both login and refresh cookies.

## Production Environment Variables

### `backend/.env`

```env
PORT=8000
NODE_ENV=production
FRONTEND_URL=https://chat.yourdomain.com
BASE_PATH=/api
MONGO_URI=mongodb://127.0.0.1:27017/chatx
JWT_ACCESS_SECRET=<random-64-char-secret>
JWT_REFRESH_SECRET=<random-64-char-secret>
JWT_ACCESS_EXPIRES_IN=15m
JWT_REFRESH_EXPIRES_IN=7d
VERIFICATION_TOKEN_SECRET=<random-64-char-secret>
VERIFICATION_TOKEN_EXPIRES_IN=1h
MAX_FILE_SIZE_MB=25
UPLOAD_DIR=/var/lib/chatx/uploads
RATE_LIMIT_ENABLED=false
SMTP_HOST=email-smtp.us-east-1.amazonaws.com
SMTP_PORT=587
SMTP_SECURE=false
SMTP_USER=<provider-smtp-username>
SMTP_PASS=<provider-smtp-password>
EMAIL_FROM="ChatX <no-reply@yourdomain.com>"
EMAIL_REPLY_TO=support@yourdomain.com
```

> **Rotation note:** Resend has been replaced by SMTP/Nodemailer. Revoke any old `RESEND_API_KEY` in the Resend dashboard and remove it from server `.env` files.

### Client Build (`client/.env.production`)

```env
VITE_BACKEND_URL=/api
```

## Example Nginx Configuration

```nginx
server {
    listen 443 ssl http2;
    server_name chat.yourdomain.com;

    # TLS certificates (e.g. Certbot)
    ssl_certificate     /etc/letsencrypt/live/chat.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/chat.yourdomain.com/privkey.pem;

    client_max_body_size 30m;

    root /var/www/chatx/dist;
    index index.html;

    # Strict security headers (served on HTML/static responses; repeated inside location blocks that declare add_header)
    add_header Content-Security-Policy "default-src 'self'; script-src 'self' 'sha256-LYWKB3nKM3VC9ISO6S+AD4m9vBLo3Z6Bel1es1p9HGc='; style-src 'self' 'unsafe-inline'; img-src 'self' blob: data:; media-src 'self' blob:; font-src 'self'; connect-src 'self' wss://chat.yourdomain.com; object-src 'none'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    add_header Permissions-Policy "camera=(), microphone=(), geolocation=(), payment=(), usb=()" always;
    add_header X-Frame-Options "DENY" always;

    # REST API (preserves /api prefix for cookie Path=/api/auth)
    location /api/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Socket.IO WebSockets
    location /socket.io/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Uploaded media served by Express upload route
    location /uploads/ {
        proxy_pass http://127.0.0.1:8000;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }

    # Self-hosted emoji dataset (built into /var/www/chatx/dist/emoji/en/{data,messages}.json)
    # Note: nginx drops server-level add_header inside any location that defines add_header,
    # so repeat core security headers alongside Cache-Control (or extract a shared include file).
    location ^~ /emoji/ {
        expires 30d;
        add_header Cache-Control "public, max-age=2592000, must-revalidate";
        add_header X-Content-Type-Options "nosniff" always;
        try_files $uri =404;
    }

    # React SPA fallback
    location / {
        try_files $uri $uri/ /index.html;
    }
}
```

### Content Security Policy (CSP) Notes

- **Verified working CSP (`0` runtime policy violations):** Tested locally against built `client/dist` across login, chat, media uploads, audio/video playback, Frimousse emoji picker, lightbox, theme switching, and settings views.
- **`script-src` (`'self' 'sha256-LYWKB3nKM3VC9ISO6S+AD4m9vBLo3Z6Bel1es1p9HGc='`):** Zero `'unsafe-inline'` for scripts. The single SHA-256 hash matches the pre-paint theme bootstrap script inside `client/index.html` (`THEME_BOOTSTRAP_INLINE_SCRIPT`, verified by `theme-bootstrap.test.ts` and synced hash). **Important:** If you ever modify that inline script in `client/index.html`, recompute its SHA-256 hash and update both `nginx` and `THEME_BOOTSTRAP_CSP_HASH` (`client/src/lib/theme-bootstrap.ts`).
- **`style-src` (`'self' 'unsafe-inline'`):** `style-src 'self'` alone blocks `sonner` (which injects a runtime `<style>` tag into `<head>`) and inline `style="..."` element attributes used by Radix Popper positioning and media seek/progress bars (`style-src-attr`). Keeping `'unsafe-inline'` restricted to `style-src` while keeping `script-src` hash-locked avoids breaking UI popovers/toasts/controls without exposing script injection.
- **`connect-src` (`'self' wss://chat.yourdomain.com`):** Permits same-origin `/api/*` REST requests, `/emoji/en/*.json`, and production Socket.IO WebSockets over TLS (`wss://`).
- **`img-src` / `media-src`:** `img-src 'self' blob: data:` permits self-hosted uploads, pending file `blob:` previews, and `data:` canvas/QR exports; `media-src 'self' blob:` permits uploaded audio/video `/uploads/*` and local preview `blob:` URLs.

## Self-Hosted Emoji Assets

ChatX renders emoji pickers via pinned **`frimousse@0.4.0`** paired with self-hosted English data from pinned **`emojibase-data@16.0.3`** (`devDependencies` in `client/package.json`). No third-party CDN (such as `jsDelivr`) is contacted at runtime.

- **Build & dev generation:** `client/public/emoji/` is git-ignored; `client/scripts/sync-emoji-data.mjs` runs automatically via `predev`, `prebuild`, and the Vite `buildStart` hook (`client/vite.config.ts`) to copy both required files from `node_modules/emojibase-data/en/` into `client/public/emoji/en/`. `postbuild` (`npm run check:emoji-dist`) verifies the assets exist and parse cleanly in `client/dist/emoji/en/`.
- **Served URL & path on disk:** `/var/www/chatx/dist/emoji/en/` served from the same origin under `/emoji/en/`:
  - `data.json`: `735,588 bytes` (~718 KiB)
  - `messages.json`: `6,499 bytes` (~6.3 KiB)
- **Caching:** Nginx serves `/emoji/` with `expires 30d` and `Cache-Control "public, max-age=2592000, must-revalidate"` so browsers cache long-term, support offline reopens via Frimousse's local cache, and still revalidate ETags cleanly after an `emojibase-data` upgrade.

## Outbound Email (SMTP / Nodemailer)

ChatX sends transactional email using **Nodemailer** over pooled SMTP (`connectionTimeout`/`greetingTimeout`: `12s`, `socketTimeout`: `15s`, TLS certificate verification strictly enabled, `requireTLS` active when `SMTP_SECURE=false` outside local unauthenticated dev). In `development` and `test`, if `SMTP_HOST` is omitted, no real mail is sent (`DEV ONLY` console logger in dev; `jsonTransport` in tests). In `production`, startup fails fast if `SMTP_HOST`, `SMTP_USER`, `SMTP_PASS`, or `EMAIL_FROM` is missing.

> **Important:** Obtain credentials directly from your email provider and **never commit real `SMTP_USER` / `SMTP_PASS` secrets to version control**. You can test the active `.env` anytime with:
> `cd backend && npm run email:test -- recipient@example.com`

### Copy-Paste Provider Examples

- **Mailpit (pinned `axllent/mailpit:v1.34.1` in `docker-compose.yml`, local development via `docker compose up -d mailpit`, UI at `http://127.0.0.1:8025`):**
  ```env
  SMTP_HOST=127.0.0.1
  SMTP_PORT=1025
  SMTP_SECURE=false
  SMTP_USER=
  SMTP_PASS=
  EMAIL_FROM="ChatX <no-reply@chatx.local>"
  ```
- **Gmail** *(requires 2-Step Verification and a generated Google App Password as `SMTP_PASS`; ~500 recipients/day limit; Gmail rewrites `From` to the authenticated account address)*:
  ```env
  SMTP_HOST=smtp.gmail.com
  SMTP_PORT=587
  SMTP_SECURE=false
  SMTP_USER=you@gmail.com
  SMTP_PASS=<16-char-google-app-password>
  EMAIL_FROM="ChatX <you@gmail.com>"
  ```
  *(Or set `SMTP_PORT=465` and `SMTP_SECURE=true` for implicit TLS.)*
- **Microsoft 365 / Outlook:**
  ```env
  SMTP_HOST=smtp.office365.com
  SMTP_PORT=587
  SMTP_SECURE=false
  SMTP_USER=you@yourdomain.com
  SMTP_PASS=<mailbox-or-app-password>
  EMAIL_FROM="ChatX <you@yourdomain.com>"
  ```
- **Brevo:**
  ```env
  SMTP_HOST=smtp-relay.brevo.com
  SMTP_PORT=587
  SMTP_SECURE=false
  SMTP_USER=<brevo-smtp-login>
  SMTP_PASS=<brevo-smtp-key>
  EMAIL_FROM="ChatX <no-reply@yourdomain.com>"
  ```
- **Amazon SES SMTP:**
  ```env
  SMTP_HOST=email-smtp.us-east-1.amazonaws.com
  SMTP_PORT=587
  SMTP_SECURE=false
  SMTP_USER=<ses-smtp-username>
  SMTP_PASS=<ses-smtp-password>
  EMAIL_FROM="ChatX <no-reply@yourdomain.com>"
  ```
  *(Replace `us-east-1` with your SES region, or use `SMTP_PORT=465` + `SMTP_SECURE=true`.)*
- **Mailgun:**
  ```env
  SMTP_HOST=smtp.mailgun.org
  SMTP_PORT=587
  SMTP_SECURE=false
  SMTP_USER=postmaster@mg.yourdomain.com
  SMTP_PASS=<mailgun-smtp-password>
  EMAIL_FROM="ChatX <no-reply@yourdomain.com>"
  ```
  *(Use `smtp.eu.mailgun.org` for EU domains, or `SMTP_PORT=465` + `SMTP_SECURE=true`.)*
- **Zoho Mail:**
  ```env
  SMTP_HOST=smtp.zoho.com
  SMTP_PORT=465
  SMTP_SECURE=true
  SMTP_USER=you@yourdomain.com
  SMTP_PASS=<zoho-app-password>
  EMAIL_FROM="ChatX <you@yourdomain.com>"
  ```
  *(Or `smtppro.zoho.com` / regional hosts like `smtp.zoho.in`, and `SMTP_PORT=587` + `SMTP_SECURE=false`.)*

### Going Live Checklist

1. **Authenticate your own domain:** Send from a domain you control and configure **SPF, DKIM, and DMARC** DNS records so messages do not land in spam or get rejected.
2. **EC2 outbound ports:** Always use **port `587` (STARTTLS) or `465` (implicit TLS)** on AWS EC2 because outbound port `25` is blocked by default.
3. **Check spam first during verification:** If a test registration or password reset message does not appear in Inbox, inspect the Spam/Junk folder before debugging SMTP settings.
4. **Use a transactional provider:** For real users, prefer a transactional relay (Amazon SES, Brevo, Mailgun, etc.) over a personal Gmail/Zoho mailbox to avoid daily caps, rate throttling, and `From` header rewrites.

## Cross-Origin Assumptions & Notes

- **Trust Proxy**: Express sets `app.set("trust proxy", 1)` so `req.ip` and rate limiters read nginx's `X-Forwarded-For` header cleanly.
- **If split across different domains in the future**:
  - `SameSite=Lax` cookies **will not** be sent reliably across distinct registrable origins (e.g., `app.example.com` -> `api.otherdomain.com`); you would need `SameSite=None; Secure` and explicit CORS origins for both REST and Socket.IO.
  - Because `SameSite=Lax` + `Path=/api/auth` is configured here, **single-origin deployment behind nginx is required in production**.
  - On localhost dev (`http://localhost:5173` calling `http://localhost:8000`), browsers treat different ports on `localhost` as same-site, so `SameSite=Lax` still works if you run without the proxy, though `VITE_BACKEND_URL=/api` via the Vite proxy is recommended so dev matches production behavior identically.

## Case-Insensitive Identity Migration (Existing Databases)

Before modifying any documents or rebuilding the `username` unique collation index, create a full MongoDB backup:

```bash
mongodump --uri="$MONGO_URI" --out="/var/backups/chatx-pre-identity-migration-$(date +%Y%m%d%H%M%S)"
```

Next, run the dry-run report (default read-only mode):

```bash
cd backend
npm run migrate:identity -- --dry-run
```

If any duplicate case-variant emails or usernames are reported, `--apply` refuses to run and exits non-zero without touching any records or indexes; resolve those duplicate accounts manually first. Once zero conflicts are reported, apply the migration and rebuild the case-insensitive `username` index:

```bash
npx ts-node -r tsconfig-paths/register scripts/migrate-case-insensitive-identity.ts --apply
```

**Rollback note**: To restore the pre-migration emails, usernames, and legacy indexes after running `--apply`, restore from the `mongodump` archive with `mongorestore --uri="$MONGO_URI" --drop <backup-dir>`.

## Deduplicate Message Reactions Migration (One Reaction Per User)

Before deploying or running against an existing database that may contain legacy multi-reaction entries per user, keep only each user's most recent reaction per message using these steps:

1. Create a full MongoDB backup before touching production data:
   ```bash
   mongodump --uri="$MONGO_URI" --out="/var/backups/chatx-pre-reaction-dedupe-$(date +%Y%m%d%H%M%S)"
   ```
2. Run the read-only dry run first (default mode; inspects all messages with `reactions.1` existing and prints exact duplicate counts without modifying any document):
   ```bash
   cd backend
   npm run migrate:dedupe-reactions
   ```
3. Once ready, apply the deduplication cleanly in idempotent batches (`200` bulk writes per batch):
   ```bash
   cd backend
   npm run migrate:dedupe-reactions -- --apply
   ```
4. **Rollback note**: To restore pre-migration `reactions` arrays after running `--apply`, restore from the `mongodump` snapshot with `mongorestore --uri="$MONGO_URI" --drop <backup-dir>`.

## Database Indexes & `autoIndex`

- Indexes for `User`, `Conversation`, `Message`, and `Report` are declared on their Mongoose schemas.
- In [database.config.ts](backend/src/config/database.config.ts), Mongoose `autoIndex` is **enabled** in `development`/`test` and **disabled** (`autoIndex: false`) when `NODE_ENV=production` so application startup never triggers surprise index builds or collection locks.
- Before modifying indexes in production, always take a full backup first:
  ```bash
  mongodump --uri="$MONGO_URI" --out="/var/backups/chatx-pre-index-sync-$(date +%Y%m%d%H%M%S)"
  ```
- Inspect pending index creations and drops with a dry run (default behavior):
  ```bash
  cd backend
  npm run db:sync-indexes -- --dry-run
  ```
- Apply the planned index changes once verified:
  ```bash
  npm run db:sync-indexes -- --apply
  ```

## Before Public Launch

- **Enable Redis-backed rate limiting**: Auth routes already include `express-rate-limit` middleware gated behind `RATE_LIMIT_ENABLED=false`. Before opening ChatX to public traffic, provision Redis, wire a Redis store for `express-rate-limit` (keeping nginx proxy headers trusted via `trust proxy`), and set `RATE_LIMIT_ENABLED=true`.
- **Rotate any credentials shared in chat or dev machines** before configuring production secrets in `backend/.env`.
