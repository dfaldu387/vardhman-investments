# Vardhman Investment

Private wealth management and mutual fund distribution portal — a two-role
Next.js application over PostgreSQL with `iron-session` cookie auth.

- **Owner** (`admin`) sees firm-wide AUM, every client, and controls what each
  client can see.
- **Investor** (`client`) sees only their own consolidated portfolio, filtered
  by their permission flags.

There is no public marketing surface. `/` is the sign-in screen and redirects
by role on success. Light and dark themes both ship, following the device by
default.

---

## Stack

| Layer | Choice |
|---|---|
| Framework | Next.js 15 (App Router, React 19, TypeScript strict) |
| Styling | Tailwind CSS v4 (CSS-first `@theme` tokens) |
| Components | shadcn/ui conventions over Radix primitives, project-owned source in `src/components/ui` |
| Charts | Recharts |
| Icons | Lucide |
| Data | PostgreSQL via `pg`, raw SQL |
| Auth | `iron-session` sealed cookie, `bcryptjs` password hashes |
| Files | Local filesystem under `UPLOAD_DIR`, streamed by an authenticated route |
| Validation | Zod, on every Server Action |
| Toasts | Sonner |
| Theming | `next-themes` (class strategy, light / dark / system) |
| QR codes | `qrcode`, rendered server-side as inline SVG |

---

## Setup

### 1. Install

```bash
npm install
cp .env.local.example .env.local
```

### 2. Point at a PostgreSQL database

Fill `.env.local` — see `.env.local.example` for the annotated version:

```
DATABASE_URL=postgresql://<user>:<password>@<host>:<port>/<database>
SESSION_SECRET=<at least 32 characters>
UPLOAD_DIR=/absolute/path/to/uploads
SEED_DEFAULT_PASSWORD=Vardhman@2026
```

Generate the session secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

`SESSION_SECRET` seals the `vi_session` cookie; changing it signs everyone out.
`UPLOAD_DIR` must be writable and **outside the web root** — the files under it
are never statically served, only streamed by the download route after a
permission check.

### 3. Apply the schema

```bash
psql "$DATABASE_URL" -f scripts/pg-schema.sql
```

The file ends with `GRANT`s to a `vardhman` role. Create it first, or strip
those lines if your `DATABASE_URL` user already owns the database:

```bash
psql "$DATABASE_URL" -c "CREATE ROLE vardhman LOGIN PASSWORD '<password>'"
```

### 4. Seed the demo book

```bash
npm run db:seed
```

Runs both seeders in order. Creates the users (bcrypt password hashes),
profiles, permissions, 23 mutual fund folios, 14 bond positions and 23
documents — including an ITR acknowledgement per client, so the return-file path
has something in it — and writes a placeholder PDF under `UPLOAD_DIR` for each
one so the download path is exercisable. Idempotent — safe to re-run.

Both seeders read their roster from `scripts/seed-data.ts`, which is also what
the verify scripts assert against. Keep it the single source: an earlier second
copy of the names inside `pg-seed.ts` drifted and broke every assertion that
matched a client by name.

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

### 5. Run

```bash
npm run dev          # http://localhost:3000
```

All seeded accounts are listed on the sign-in screen in development only
(`NODE_ENV !== "production"`).

---

## Routes

| Route | Role | What it is for |
|---|---|---|
| `/` | anyone | Sign-in. Signed-in visitors are bounced to their own home. |
| `/admin` | owner | Firm overview: AUM, asset mix, registrar split, the client book. |
| `/admin/customers` | owner | The whole book with search and filters; row opens the slide-over, the icon opens the full page. |
| `/admin/customers/[id]` | owner | One client in full: holdings, allocation, portal access, documents. |
| `/admin/bonds` | owner | Add and maintain fixed income positions for any client. |
| `/admin/reports` | owner | Document library — publish, filter and withdraw client documents. |
| `/portal` | client | Consolidated position, allocation, holdings and the latest documents. |
| `/portal/holdings` | client | Every folio and position, with filters and sorting. |
| `/portal/reports` | client | Documents by year and type, with gated downloads. |
| `/portal/app` | client | Install the companion app (real QR codes when links are set). |
| `/profile` | both | Contact details, KYC on record, and — for a client — what they can see. |
| `/settings` | both | Appearance; for the owner, firm defaults and store links. |

### Filters

Every table surface uses the same toolbar primitives (`src/components/ui/filter-bar.tsx`):
a search field, one `Select` per facet, a live result count, and a chip per
active filter so a surprising result set always has a visible cause.

| Surface | Facets |
|---|---|
| Customers | search (name / e-mail / phone / PAN), portal access, asset classes held, portfolio size band, six sort orders |
| Documents (owner) | search (title / client / note), client, document type, financial year, whether the client can download |
| Holdings (client) | funds: search, registrar, four sort orders · bonds: search, time-to-maturity band, four sort orders |
| Reports (client) | search, financial year, document type |

---

## Documents and return files

The owner publishes a document from `/admin/reports`, from a client's page, or
from the upload icon on any customer row. `uploadReportAction` validates the
form with Zod, checks the session role, confirms the target really is a client,
writes the bytes under `UPLOAD_DIR`, then records the metadata — and deletes the
file again if that insert fails, so a row never points at nothing.

Documents carry a `category` (`returns`, `statement`, `capital_gains`,
`tax_proof`, `other`), the byte count, the MIME type, an optional note for the
client, and the owner who published them. `returns` is the ITR pack the user
asked for: the owner uploads it per customer and only that customer sees it.

Accepted: PDF, PNG, JPEG, XLSX, XLS, CSV, up to 15 MB. The object key is
`clients/<client id>/<fy>/<timestamp>-<random>.<ext>` — derived server-side, so
a crafted filename cannot traverse the bucket.

---

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run lint` | ESLint (`next/core-web-vitals`, `next/typescript`) |
| `npm run db:seed` | Load the demo book (accounts, then holdings and documents) |
| `npm run verify:data` | Call the real loaders and assert they filter by permission |
| `npm run verify:pages [url]` | Request every route as each role and assert the rendered HTML |
| `npm run verify:uploads [url]` | Publish a document, download it as its client, confirm everyone else is refused, then withdraw it |
| `npm run verify:signout [url]` | Assert sign-out destroys the session, and re-check the route guards |

218 assertions in total. All four need a seeded database; all but `verify:data`
also need a running server (defaults to `http://localhost:3100`).

`verify:data` imports the loader functions directly. They are marked
`server-only`, and `src/lib/auth.ts` pulls `next/navigation`, neither of which
resolves in a plain Node process — so it runs under
`scripts/tsconfig.verify.json`, which maps those two specifiers to stubs in
`scripts/stubs/`. The app build never reads that tsconfig, and the loaders under
test are untouched.

---

## Authorization

**The database is no longer an authority.** `scripts/pg-schema.sql` defines no
row-level security: grep it for `POLICY` and you will find none. Every rule is
application-level, so a query written without its permission guard returns
everything. Read that as a standing constraint on new code, not a detail.

1. **`src/middleware.ts`** — decodes the `vi_session` cookie, reads the caller's
   role from it, and keeps each role inside its own route tree. Everything under
   `/auth/` is passed straight through: these are route handlers that guard
   themselves, and redirecting them here is what once broke sign-out entirely
   (`verify:signout` exists to catch that regression).
2. **Server guards** — `requireAdmin()` / `requireClient()` in `src/lib/auth.ts`
   re-assert the role inside the page itself, and every Server Action checks the
   session again before writing.
3. **Per-query filtering** — each loader applies the client's permission flags
   itself. `loadClientPortfolio` skips the MF query entirely when
   `view_mutual_funds` is false, rather than fetching and hiding.

### What each role may reach

| Data | Client | Owner |
|---|---|---|
| `profiles` | own row; may edit name and phone, never `role`, `email` or `pan_masked` | all rows |
| `client_permissions` | reads own flags, never writes them | reads and writes |
| `mf_holdings` | own rows **only while `view_mutual_funds`** | all rows |
| `bond_holdings` | own rows **only while `view_bonds`** | all rows |
| `client_reports` | own rows — titles stay visible so a locked row can render | all rows |
| document bytes | own files **only while `can_download_reports`** | all files |
| `app_settings` | reads store links and support address, never writes | reads and writes |

Revoking `view_mutual_funds` removes those rows from the query, not just the UI —
the portfolio total is recomputed from what remains, so the headline figure
always equals the sum of what is on screen. `verify:data` asserts that equality
for every seeded client, and `verify:pages` confirms the withheld figure appears
nowhere in the HTML.

### Report downloads

`file_url` is a path relative to `UPLOAD_DIR`, which sits outside the web root —
nothing under it is statically served. The only route to the bytes is
`GET /api/reports/[id]/download`, which checks the session, that the report
belongs to the caller, and `can_download_reports`, before reading the file. So
turning the flag off blocks the download itself, not merely the button.

`verify:uploads` asserts each refusal separately: 401 anonymous, 403 for another
client, and 403 for a client who owns the document but has downloads revoked.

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
    db.ts                       pg Pool · query · queryOne
    session.ts                  iron-session cookie
    auth.ts  format.ts  portfolio.ts  client-portfolio.ts  market.ts  validations.ts
    settings.ts  admin-customers.ts  admin-client-detail.ts  admin-documents.ts
    env.ts  utils.ts
  types/database.ts
server/actions/                 auth · permissions · bonds · clients · reports · account
scripts/
  pg-schema.sql                 tables, enums, indexes, triggers, grants
  pg-seed.ts  pg-seed-holdings.ts  seed-data.ts  make-pdf.ts
  test-session.ts               shared cookie sealing for the verify scripts
  tsconfig.verify.json  stubs/  so verify-data can import server-only loaders
  verify-data · verify-pages · verify-uploads · verify-signout
```

`supabase/migrations/` is retained for history only; `scripts/pg-schema.sql` is
what actually builds the database. The RLS policies in `0002_rls.sql` are **not**
in force — see Authorization above.

---

## Design system

Institutional fintech: a light slate canvas, white cards, 1px borders, a deep
navy accent, and emerald/rose reserved strictly for gains and losses. Inter
throughout, with `tabular-nums` (the `.num` class) on every ₹ amount,
percentage and XIRR so figures align down a column.

Tokens live in `src/app/globals.css`. Semantic values sit on `:root` and
`.dark` so they can swap at runtime; `@theme inline` maps the Tailwind
utilities onto those variables rather than copying their values at build time.
Brand chrome (the ticker strip, the sign-in panel) uses its own `--chrome`
token and stays deep navy in both themes.

### Light and dark

`next-themes` with the class strategy; the inline bootstrap script applies the
stored choice before first paint, so there is no flash. The header toggle
cycles light → dark → system, and Settings offers the three explicitly. Dark
mode is a selected set of steps against the dark surface, not an inverted
light palette — see the chart colours below.

Amounts use the Indian lakh–crore convention (`₹5.28 Cr`, `₹52.84 L`) with the
exact rupee figure kept in a `title` attribute. All formatting goes through
`src/lib/format.ts` so precision and sign conventions never drift between
screens.

### Chart colour

Series colours are bound to the slice *key*, never to its rank, so hiding a
category never repaints the ones that remain.

| Mode | Slots | Surface | Result |
|---|---|---|---|
| Light | `#257de0` · `#f47230` · `#00b894` | white | all checks pass; orange and aqua below 3:1 contrast |
| Dark | `#338ced` · `#e76624` · `#00a888` | `#1a212b` | all checks pass, contrast included |

Both sets clear the all-pairs colour-vision-deficiency and normal-vision
separation floors on their own surface. Because the light set's orange and aqua
sit below 3:1 against white, every slice is additionally named and valued in
the figures list beside the donut; identity never rests on colour alone.

### Market ticker

`src/lib/market.ts` ships a deterministic **simulated** feed so the ticker is
never empty, and the UI labels it `Simulated` for as long as that is true.
Levels advance on a 5-second tick along a smooth deterministic walk — a pure
function of the tick index, so the server render and the client's first poll
agree — and each printed level flashes green or red when it changes. The strip
also reports the real NSE/BSE session state from the clock in IST
(pre-open 09:00, regular 09:15–15:30, closed, weekend). The client polls on the
same 5-second beat and stops while the tab is hidden.

Replace the body of `fetchIndexQuotes()` with a real provider — the commented
shape is in the file — and the badge disappears on its own.

### Companion app

Store links come from **Settings → Mobile app links**, falling back to
`NEXT_PUBLIC_APP_STORE_URL` / `NEXT_PUBLIC_PLAY_STORE_URL`. When a link is set
the QR code is real: generated server-side with `qrcode` and inlined as SVG, so
no QR library reaches the browser. With no link set the buttons render visibly
inert and the panel says the link has not been published — never a scannable
square that resolves nowhere.

---

## Implementation notes

### Suspense boundaries and 404 status

`/admin` and `/admin/customers` put their Suspense boundary **inside the page**
instead of using a route-level `loading.tsx`. A `loading.tsx` at either segment
also wraps every nested route — including `/admin/customers/[id]` — and once
that boundary flushes the shell, a `notFound()` deeper in the tree can no
longer set the status code: the browser receives 200 with the not-found UI
inside the dashboard chrome. Scoping the boundary to each page's own body keeps
both the skeleton and a correct 404. `/admin/customers/[id]` also resolves the
client in `generateMetadata`, which runs before the response is committed.

### Scroll containment

The shell is `h-svh` with `overflow-hidden`, and only `<main>` scrolls. The
sidebar and header therefore cannot drift over the content on a long page, and
the account menu lives in the header rather than a sidebar footer.

---

## Known gaps

- No automated browser/visual regression pass. `verify:pages` asserts rendered
  HTML, not layout, and no screenshots were taken.
- **No row-level security.** `scripts/pg-schema.sql` carries none, so every
  permission rule is application-level and a query written without its guard
  returns everything. `verify:data` reports the policy count and asserts the
  loaders that exist; it cannot catch a new one that forgets. Restoring
  database-level enforcement is the single largest outstanding item.
- **Sign-out does not revoke the token.** `iron-session` is stateless, so a
  cookie captured before sign-out stays valid for its full 7-day `maxAge`.
  Revocation needs a server-side session store or a token-version column.
- The upload **Server Action** is verified through the same data path it takes
  (`verify:uploads`), not by invoking the action over HTTP — Next.js action
  endpoints are keyed by a build-time id that is impractical to address from a
  script. The *download* route is a plain route handler and **is** exercised
  over HTTP, as each role.
- `GET /api/reports/[id]/download` sets `Content-Disposition` without a file
  extension, so browsers save e.g. `FY-2025-26-annual-statement` with no
  `.pdf`.
- Mutual fund holdings are read-only in the UI; the owner can add and edit bonds
  but folios are expected to arrive from a CAMS/KFintech feed.
- `xirr` is stored, not computed. `blended_xirr` is the value-weighted average
  of the stored folio figures.
- Statement PDFs in the demo are generated placeholders.
