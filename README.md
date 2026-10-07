# talent-sourcer-web

Web app for [talent-sourcer](../talent-sourcer): Next.js (App Router), TypeScript, Tailwind, shadcn/ui, TanStack Query. See `talent-sourcer/docs/frontend-plan.md` for the full plan.

## Run locally

Needs the Python API running first (`sourcer api` in `talent-sourcer`, port 8001).

```bash
pnpm install
cp .env.example .env.local     # set API_SERVICE_KEY to the same value as in talent-sourcer/.env
pnpm dev                       # http://localhost:3100
```

## Scripts

| Command | What |
|---|---|
| `pnpm typecheck` / `pnpm lint` | TypeScript and ESLint |
| `pnpm test` | Vitest unit tests |
| `pnpm test:e2e` | Playwright in the installed Chrome at phone, tablet and desktop widths (own server on port 3110) |
| `pnpm gen:api` | Regenerate `src/lib/api/schema.d.ts` from the running API's OpenAPI |

## How it talks to the API

The browser only calls `/api/backend/*`. That route handler adds the secret service key, which never reaches the browser. Until sign-in exists (Phase 1) it forwards `/health` only and refuses everything else.

## When the disk is nearly full

Builds and caches can fail or hang a database when the disk has only a few hundred MB free. Keep them in memory instead (macOS):

```bash
scripts/ramdisk.sh up .next-e2e 600   # then: pnpm test:e2e
scripts/ramdisk.sh up .next 500       # then: pnpm dev
scripts/ramdisk.sh down .next-e2e     # eject when finished
```

Contents vanish on eject or restart; they are only caches and are rebuilt.
