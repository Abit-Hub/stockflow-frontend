# StockFlow frontend

Next.js 16 (App Router) + Tailwind 4. Talks to the StockFlow API.

## Local development
```bash
cp .env.example .env        # point NEXT_PUBLIC_API_URL at your API
pnpm install
pnpm dev                    # http://localhost:3000
```

## Environment
`NEXT_PUBLIC_API_URL`: API base URL including `/api/v1`. It is baked in at **build** time, so redeploy after changing it.

## Deploy (Netlify)
1. Import the repo. Netlify detects Next.js; `netlify.toml` sets the build command and Node 20 (do not set a publish directory).
2. Add `NEXT_PUBLIC_API_URL=https://<api-host>/api/v1` under Site settings -> Environment variables, then deploy.
3. Add the Netlify URL to the API's `ALLOWED_ORIGINS`.

## Checks
`pnpm lint` / `pnpm exec tsc --noEmit` / `pnpm build` (also run in CI).

## Known limits
Auth tokens live in JS-readable cookies (`SameSite=Strict`). Moving to httpOnly cookies requires the API and site to share a registrable domain (e.g. `app.` and `api.` of one domain).
