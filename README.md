# Vardhman Investment

Private wealth management and mutual fund distribution portal — a two-role
Next.js application over Supabase Postgres with Row-Level Security.

- **Owner** (`admin`) sees firm-wide AUM, every client, and controls what each
  client can see.
- **Investor** (`client`) sees only their own consolidated portfolio, filtered
  by their permission flags.

There is no public marketing surface. `/` is the sign-in screen and redirects
by role on success.

---

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router, React 19, TypeScript strict) |
| Styling | Tailwind CSS v4 (CSS-first `@theme` tokens) |
| Components | shadcn/ui conventions over Radix primitives, project-owned source in `src/components/ui` |
| Charts | Recharts |
| Icons | Lucide |
| Data | Supabase — Postgres, Auth, Storage, RLS |
| Validation | Zod, on every Server Action |
| Toasts | Sonner |

---

## Setup

### 1. Install

```bash
npm install
cp .env.local.example .env.local
```

### 2. Point at a Supabase project

Fill `.env.local`:

```
NEXT_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=<anon / publishable key>
SUPABASE_SERVICE_ROLE_KEY=<service role key>   # server only, never shipped to the browser
SEED_DEFAULT_PASSWORD=Vardhman@2026
```

**Or run everything locally** (Docker required):

```bash
npx supabase start          # prints the local URL and keys
```

This repository's `supabase/config.jsonc` is already set up for a local stack on
ports `54421`+ (so it coexists with another local Supabase project on the
defaults), with Studio and the log collector disabled — neither can bind its
Docker volumes when a Linux Docker engine is driven from a Windows host. Re-enable
them in `config.jsonc` if your Docker setup supports it.

### 3. Apply the schema

```bash
npx supabase db push          # hosted project
# or
npx supabase db reset         # local: re-applies migrations, then supabase/seed.sql
```

Migrations run in order:

| File | Contents |
|---|---|
| `0001_schema.sql` | enums, five tables, indexes, `updated_at` triggers, the `handle_new_user` provisioning trigger, the private `client-reports` bucket |
| `0002_rls.sql` | `is_admin()` / `client_has_permission()` helpers and every RLS policy |
| `0003_functions.sql` | `admin_portfolio_totals()` and `admin_client_overview()` aggregate RPCs |

Against a hosted project you can also paste the three files into the SQL editor
in order.

### 4. Seed the demo book

```bash
npm run db:seed
```

Creates the auth users, profiles, permissions, 23 mutual fund folios, 14 bond
positions, 17 statements, and uploads a placeholder PDF for each statement so
the download path is exercisable. Idempotent — safe to re-run.

```
Owner    admin@vardhmaninvestment.in
Clients  arjun.mehta@example.in        funds ✓  bonds ✓  downloads ✓
         priya.iyer@example.in         funds ✓  bonds ✗  downloads ✓
         rohit.deshpande@example.in    funds ✗  bonds ✓  downloads ✓
         ananya.krishnan@example.in    funds ✓  bonds ✓  downloads ✗
         vikram.rathore@example.in     funds ✓  bonds ✓  downloads ✓
         meera.subramanian@example.in  funds ✓  bonds ✓  downloads ✓
Password Vardhman@2026   (or $SEED_DEFAULT_PASSWORD)
```

The three clients with a revoked flag exist specifically so each gating path is
visible without touching a switch.

`npm run db:seed:sql > supabase/seed.sql` regenerates the portable SQL seed from
the same dataset. That file resolves clients by e-mail and is a no-op until the
matching auth users exist, so it is safe to run at any point.

### 5. Run

```bash
npm run dev          # http://localhost:3000
```

All seeded accounts are listed on the sign-in screen in development only
(`NODE_ENV !== "production"`).

---

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (`next/core-web-vitals`, `next/typescript`) |
| `npm run db:seed` | Load the demo book |
| `npm run db:seed:sql` | Emit the dataset as SQL |
| `npm run verify:rls` | Sign in as each seeded user and assert what RLS allows |
| `npm run verify:pages [url]` | Request every route as each role and assert the rendered HTML |

Both verify scripts need a seeded database; `verify:pages` also needs a running
server (defaults to `http://localhost:3100`).

---

## Authorization

Three layers. The database is the authority; the other two are defence in depth
and better UX.

1. **`src/middleware.ts`** — refreshes the auth cookie on every request,
   resolves the caller's role from `profiles`, and keeps each role inside its own
   route tree. If Supabase Auth is unreachable the request is treated as signed
   out: an outage must not become a bypass.
2. **Server guards** — `requireAdmin()` / `requireClient()` in `src/lib/auth.ts`
   re-assert the role inside the page itself, and every Server Action checks the
   session again before writing.
3. **Row-Level Security** — `supabase/migrations/0002_rls.sql`.

### Policy summary

| Table | Client | Owner |
|---|---|---|
| `profiles` | reads own row; may edit contact details but **not** `role` | full access |
| `client_permissions` | reads own flags, cannot write them | full access |
| `mf_holdings` | own rows **only while `view_mutual_funds`** | full access |
| `bond_holdings` | own rows **only while `view_bonds`** | full access |
| `client_reports` | own rows (titles stay visible so a locked row can render) | full access |
| `storage.objects` (`client-reports`) | no policy — no direct access at all | full access |

Revoking `view_mutual_funds` removes those rows from *every* query, not just the
UI — the client's portfolio total is recomputed from what remains, so the
headline figure always equals the sum of what is on screen.

`is_admin()` and `client_has_permission()` are `SECURITY DEFINER` with a pinned
`search_path`, so reading `profiles.role` from inside a `profiles` policy does
not recurse.

### Report downloads

`file_url` is a path inside the **private** `client-reports` bucket, never a
public URL. Clients hold no storage policy, so the only route to the bytes is
`getReportDownloadUrlAction`, which verifies `can_download_reports` server-side
and then mints a 60-second signed URL with the service role. Turning the flag
off blocks the download itself, not merely the button.

---

## Structure

```
src/
  middleware.ts                 edge auth guard + role routing
  app/
    page.tsx                    /  — sign-in (no public landing page)
    layout.tsx                  Inter, tokens, toaster
    error.tsx  not-found.tsx    root boundaries
    auth/signout/route.ts       POST-only sign-out
    api/market/route.ts         index quotes for the ticker (authenticated)
    (dashboard)/
      layout.tsx                shell: ticker + sidebar + top bar
      admin/                    page · loading · error · bonds/
      portal/                   page · loading · error · reports/
  components/
    ui/                         Button, Card, Dialog, Sheet, Switch, Tabs, Select, Table, …
    shell/                      AppShell, MarketTicker, PageHeader, nav config, brand
    data/                       Money/Delta/Xirr figures, KpiCard, holdings tables
    charts/                     AllocationDonut
    admin/                      ClientsTable, ClientDetailDrawer, BondsManager, BondFormDialog, PermissionSwitch
    portal/                     PortfolioSummary, HoldingsPanel, ReportsSection, AppDownloadCard
    auth/                       LoginForm
  lib/
    supabase/{client,server,admin,middleware}.ts
    auth.ts  format.ts  portfolio.ts  client-portfolio.ts  market.ts  validations.ts  env.ts  utils.ts
  types/database.ts
server/actions/                 auth · permissions · bonds · clients · reports
supabase/
  migrations/                   0001_schema · 0002_rls · 0003_functions
  seed.sql                      generated, portable
scripts/                        seed-data · seed · make-pdf · verify-rls · verify-pages
```

Row types in `src/types/database.ts` are declared as `type`, not `interface` —
interfaces get no implicit index signature and so fail Supabase's
`GenericTable` constraint, which silently degrades every query result to
`never`. Regenerate with
`npx supabase gen types typescript --project-id <ref> --schema public`.

---

## Design system

Institutional fintech: a light slate canvas, white cards, 1px borders, a deep
navy accent, and emerald/rose reserved strictly for gains and losses. Inter
throughout, with `tabular-nums` (the `.num` class) on every ₹ amount,
percentage and XIRR so figures align down a column. Tokens live in
`src/app/globals.css` under `@theme`.

Amounts use the Indian lakh–crore convention (`₹5.28 Cr`, `₹52.84 L`) with the
exact rupee figure kept in a `title` attribute. All formatting goes through
`src/lib/format.ts` so precision and sign conventions never drift between
screens.

### Chart colour

Series colours are the three validated categorical slots — blue `#257de0`,
orange `#f47230`, aqua `#00b894` — bound to the slice *key*, never to its rank,
so hiding a category never repaints the ones that remain. The set clears the
all-pairs colour-vision-deficiency and normal-vision separation floors on a
white surface. Orange and aqua sit below 3:1 contrast against white, so every
slice is additionally named and valued in the figures list beside the donut;
identity never rests on colour alone.

### Market ticker

`src/lib/market.ts` ships a deterministic **simulated** feed so the ticker is
never empty, and the UI labels it `Simulated` for as long as that is true.
Replace the body of `fetchIndexQuotes()` with a real provider — the commented
shape is in the file — and the badge disappears on its own.

### Companion app card

`NEXT_PUBLIC_APP_STORE_URL` and `NEXT_PUBLIC_PLAY_STORE_URL` turn the store
buttons into real links; until they are set the buttons render as visibly
inert. The QR block is drawn as a labelled placeholder panel rather than a
scannable-looking square that resolves nowhere.

---

## Known gaps

- No automated browser/visual regression pass. `verify:pages` asserts rendered
  HTML, not layout.
- Mutual fund holdings are read-only in the UI; the owner can add and edit bonds
  but folios are expected to arrive from a CAMS/KFintech feed.
- `xirr` is stored, not computed. `blended_xirr` is the value-weighted average
  of the stored folio figures.
- Statement PDFs in the demo are generated placeholders.
