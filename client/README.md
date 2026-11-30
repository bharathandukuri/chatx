# React + TypeScript + Vite + shadcn/ui

This is a template for a new Vite project with React, TypeScript, and shadcn/ui.

## Local Setup

1. Copy `client/.env.example` to `client/.env`:
   ```bash
   cp client/.env.example client/.env
   ```
2. Keep `VITE_BACKEND_URL=/api` in `client/.env` so API calls go through the Vite proxy (matching single-origin production).
3. Restart the Vite dev server after changing `client/.env` so updated env values take effect.
4. Run the backend with `BASE_PATH=/api` (and ensure `PORT` matches `VITE_PROXY_TARGET` in `client/.env`, default `http://localhost:8000`).

## Adding components

To add components to your app, run the following command:

```bash
npx shadcn@latest add button
```

This will place the ui components in the `src/components` directory.

## Using components

To use the components in your app, import them as follows:

```tsx
import { Button } from "@/components/ui/button"
```
