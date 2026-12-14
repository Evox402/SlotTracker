# Tech stack defaults

Propose these as the recommended answers. Deviate only when a requirement forces it, and say which one.

## Frontend / PWA (default)
- **Vite + React + TypeScript (strict) + Tailwind + shadcn/ui**
- PWA: `vite-plugin-pwa` (manifest + service worker, offline after first load)
- Local persistence: **IndexedDB via Dexie** (localStorage only for tiny settings)
- Routing only if more than one screen: React Router

## Backend (only when needed)
- Multi-device sync or multi-user: **PocketBase** (self-hosted on the home server) or **Supabase** (cloud)
- Logic beyond CRUD: Hono (TS) or FastAPI (Python)
- No backend is the default for single-user apps.

## Quality tooling (always; these are the mandatory gates)
- **Vitest** + Testing Library for unit/integration tests at the agreed seams
- **Playwright** for end-to-end tests and the `verify-app` skill (at the project's viewports)
- `/design review` uses **Agentation** (React) or Playwright (everything else). `/scaffold` asks; don't ask here.
- ESLint + `tsc --noEmit`; `npm run check` = lint + typecheck + tests
- GitHub Actions CI runs `check`, `build` and `test:e2e` on every PR

## Deployment tiers (pick the lowest that satisfies the requirements)
1. **Static PWA on GitHub Pages** (default for single-user apps): free, deploys on merge to `main`, installable on phone.
   Human step once: Settings → Pages → Source: GitHub Actions. Private repos need a paid plan for Pages;
   otherwise use Cloudflare Pages.
2. **Home server** (Raspberry Pi with Docker + Caddy) when it must be always-on on the LAN or needs a backend.
3. **VPS** only for internet-facing multi-user apps.

## Cloud-session constraints to keep in mind
- Agents can't create repos, change repo settings, or enable Pages; those are human one-time steps.
- Bun has known proxy issues in Claude Code cloud sessions; prefer npm.
- Secrets go in the cloud environment's network secrets, never in the repo.
