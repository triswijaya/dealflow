# Release checklist

What has to be true before DealFlow serves real customers. Tick a box only with evidence (a command output, a dashboard, a test run), as `requirement.md` section 20.3 asks.

## 1. Environment (Vercel project)

`src/server/env.ts` refuses to boot on a bad configuration, and names the field. For a hosted environment:

| Variable | Rule |
|---|---|
| `APP_ENV` | `production` for the live site, `demo` or `preview` otherwise. Never `local` or `test` on a hosted deployment. |
| `DATABASE_URL` | The connection the running app uses. |
| `DATABASE_MIGRATION_URL` | Used only by `pnpm db:migrate`, never at runtime. Use a direct (non-pooled) connection if the host pools. |
| `BETTER_AUTH_SECRET` | The schema only requires a non-empty value; generate it with `openssl rand -base64 32`, a different one per environment. |
| `BETTER_AUTH_URL`, `APP_URL` | The public origin, with `https://`. Better Auth trusts only this origin. |
| `EMAIL_FROM` | A sender on a domain verified at the email provider. |
| `EMAIL_PROVIDER_API_KEY` | Required when `APP_ENV=production`. Without it nothing is sent. |
| `CRON_SECRET` | At least 16 characters, required outside local and test. Vercel Cron sends it as a bearer token; without it `/api/cron/*` answers 401 forever. |
| `SENTRY_*` | Optional until Sentry is added; revisit the CSP in `src/server/security/headers.ts` when it is. |

- [ ] Every variable above is set in Vercel for the Production environment, and none is copied from a preview.

## 2. Database

Migrations 0020 to 0030 change data (stages, orders, receipts and settlements, `payments` dropped). Take a backup first.

```sh
pnpm db:check      # no drift between schema.ts and the migrations
pnpm db:migrate    # against DATABASE_MIGRATION_URL
pnpm reconcile     # exits 1 on any error group
```

- [ ] A backup was taken and a restore was tried on a scratch database (the restore drill).
- [ ] `pnpm reconcile` printed `all invariants hold`, or every warning is understood (leftover `outbox_dead` rows from tests are a warning, not an error).

## 3. Scheduled jobs

`vercel.json` declares two daily crons (the Hobby plan allows one run per day each): `/api/cron/outbox` at 01:00 UTC and `/api/cron/daily-summary` at 01:30 UTC.

- [ ] After the first deploy, `curl -H "Authorization: Bearer $CRON_SECRET" https://<origin>/api/cron/outbox` answers 200, and the same call without the header answers 401.
- [ ] A test quotation sent by email arrives, so the outbox and the provider are really connected.

## 4. Health and monitoring

- [ ] `GET /api/health` answers `200 {"status":"ok"}` and `GET /api/health/ready` answers `200 {"status":"ready"}` on the live origin.
- [ ] An uptime monitor watches `/api/health/ready`.
- [ ] Error reporting (Sentry) is on and a deliberate test error shows up.

## 5. The same checks CI runs

```sh
pnpm audit --prod --audit-level=critical
pnpm lint && pnpm typecheck && pnpm test:unit
pnpm db:check && pnpm test:integration
pnpm build
pnpm reconcile && pnpm test:e2e     # on a seeded throwaway database only
```

- [ ] The latest run of `.github/workflows/ci.yml` on `main` is green.

## 6. Demo environment

- [ ] The demo deployment has its own database. `pnpm db:seed --reset` empties every table, so it is never pointed at production.
