/**
 * Data-layer authorization check.
 *
 *   npx tsx scripts/verify-data.ts
 *
 * Replaces the old scripts/verify-rls.ts, which signed in as each user and let
 * Postgres refuse the rows it was not allowed to see. That test is no longer
 * meaningful: the PostgreSQL schema has NO row-level security (grep
 * scripts/pg-schema.sql for "POLICY" — there are none), so a database
 * connection is omnipotent and proves nothing about what a user can reach.
 *
 * Every permission rule now lives in application code. This script calls the
 * real loader functions the pages call, and asserts they filter correctly.
 * Enforcement at the HTTP boundary is covered by verify-pages.ts, and the
 * document path by verify-uploads.ts.
 *
 * KNOWN GAP, stated plainly: because nothing is enforced in the database, any
 * future query written without the permission guard silently returns
 * everything. These assertions cover the loaders that exist today; they cannot
 * catch a new one that forgets.
 */
import { config } from "dotenv";

config({ path: ".env.local" });
config({ path: ".env" });

import { pool, reporter, userFor } from "./test-session";
import { loadClientPortfolio } from "../src/lib/client-portfolio";
import { loadAdminClientDetail } from "../src/lib/admin-client-detail";
import { loadCustomerRows } from "../src/lib/admin-customers";
import { loadDocumentRows } from "../src/lib/admin-documents";
import { getAppSettings } from "../src/lib/settings";
import { getClientPermissions } from "../src/lib/auth";
import { summarise } from "../src/lib/portfolio";
import { SEED_CLIENTS } from "./seed-data";

const { check, section, finish } = reporter();

/** Row counts straight from the table, ignoring any permission logic. */
async function rawCounts(clientId: string) {
  const [{ rows: mf }, { rows: bonds }, { rows: reports }] = await Promise.all([
    pool.query("SELECT count(*)::int AS n FROM mf_holdings WHERE client_id = $1", [clientId]),
    pool.query("SELECT count(*)::int AS n FROM bond_holdings WHERE client_id = $1", [clientId]),
    pool.query("SELECT count(*)::int AS n FROM client_reports WHERE client_id = $1", [clientId]),
  ]);
  return { mf: mf[0].n as number, bonds: bonds[0].n as number, reports: reports[0].n as number };
}

async function main() {
  section("Schema reality check");
  const { rows: policies } = await pool.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM pg_policies WHERE schemaname = 'public'",
  );
  const { rows: rlsTables } = await pool.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace WHERE n.nspname = 'public' AND c.relkind = 'r' AND c.relrowsecurity",
  );
  console.log(
    `  NOTE  ${policies[0].n} RLS policies and ${rlsTables[0].n} RLS-enabled tables in public.`,
  );
  console.log(
    "        Authorization is application-level only. These checks assert the",
  );
  console.log("        loaders; they cannot protect a query that skips them.\n");

  // --------------------------------------------------- per-client loaders ---
  for (const seeded of SEED_CLIENTS) {
    const user = await userFor(seeded.email);
    const perms = await getClientPermissions(user.id);
    const raw = await rawCounts(user.id);
    const portfolio = await loadClientPortfolio(user.id);

    const flags = `funds ${perms.view_mutual_funds ? "✓" : "✗"} bonds ${
      perms.view_bonds ? "✓" : "✗"
    } downloads ${perms.can_download_reports ? "✓" : "✗"}`;
    section(`${seeded.full_name} (${flags})`);

    check(
      "permission flags match the seed",
      perms.view_mutual_funds === seeded.permissions.view_mutual_funds &&
        perms.view_bonds === seeded.permissions.view_bonds &&
        perms.can_download_reports === seeded.permissions.can_download_reports,
    );

    // Funds
    if (perms.view_mutual_funds) {
      check(
        `returns all ${raw.mf} MF folios`,
        portfolio.mf.length === raw.mf,
        `got ${portfolio.mf.length}`,
      );
      check("every folio belongs to this client", portfolio.mf.every((h) => h.client_id === user.id));
    } else {
      check(
        `hides all ${raw.mf} MF folios`,
        portfolio.mf.length === 0,
        `${raw.mf} rows exist in the table, loader returned ${portfolio.mf.length}`,
      );
      check("MF value is excluded from the total", portfolio.totals.mfTotal === 0);
    }

    // Bonds
    if (perms.view_bonds) {
      check(
        `returns all ${raw.bonds} bond positions`,
        portfolio.bonds.length === raw.bonds,
        `got ${portfolio.bonds.length}`,
      );
      check("every position belongs to this client", portfolio.bonds.every((b) => b.client_id === user.id));
    } else {
      check(
        `hides all ${raw.bonds} bond positions`,
        portfolio.bonds.length === 0,
        `${raw.bonds} rows exist in the table, loader returned ${portfolio.bonds.length}`,
      );
      check("bond value is excluded from the total", portfolio.totals.bondsTotal === 0);
    }

    // Document titles stay readable even when downloads are off — the gate is
    // on the bytes, not the listing.
    check(
      `lists all ${raw.reports} documents regardless of the download flag`,
      portfolio.reports.length === raw.reports,
      `got ${portfolio.reports.length}`,
    );

    // The headline figure must equal the sum of what is actually returned.
    const visible =
      portfolio.mf.reduce((a, h) => a + Number(h.current_value), 0) +
      portfolio.bonds.reduce((a, b) => a + Number(b.current_value), 0);
    check(
      "portfolio total equals the sum of visible holdings",
      Math.abs(portfolio.totals.total - visible) < 0.01,
      `${portfolio.totals.total.toFixed(2)} vs ${visible.toFixed(2)}`,
    );

    // A revoked class must not leak through the whole-book figure.
    if (!perms.view_mutual_funds || !perms.view_bonds) {
      const whole = summarise(
        await pool
          .query("SELECT * FROM mf_holdings WHERE client_id = $1", [user.id])
          .then((r) => r.rows),
        await pool
          .query("SELECT * FROM bond_holdings WHERE client_id = $1", [user.id])
          .then((r) => r.rows),
      );
      check(
        "the whole-book total is strictly larger than what the client sees",
        whole.total > portfolio.totals.total,
        `whole ₹${(whole.total / 1e7).toFixed(2)} Cr vs visible ₹${(
          portfolio.totals.total / 1e7
        ).toFixed(2)} Cr`,
      );
    }
  }

  // --------------------------------------------------------- owner loaders ---
  section("Owner loaders see the whole book");
  const rows = await loadCustomerRows();
  check("one row per client", rows.length === SEED_CLIENTS.length, `got ${rows.length}`);
  check(
    "document counts are attached",
    rows.every((r) => Number.isFinite(Number(r.document_count))),
  );
  check(
    "a client with funds revoked still shows their MF value to the owner",
    Number(rows.find((r) => r.email === "rohit.deshpande@example.in")?.mf_value ?? 0) > 0,
  );

  const arjun = await userFor("arjun.mehta@example.in");
  const detail = await loadAdminClientDetail(arjun.id);
  const arjunRaw = await rawCounts(arjun.id);
  check("client detail resolves", detail !== null);
  check(
    "it carries every folio, position and document",
    detail?.mf.length === arjunRaw.mf &&
      detail?.bonds.length === arjunRaw.bonds &&
      detail?.reports.length === arjunRaw.reports,
    `${detail?.mf.length}/${arjunRaw.mf} MF · ${detail?.bonds.length}/${arjunRaw.bonds} bonds · ${detail?.reports.length}/${arjunRaw.reports} docs`,
  );

  check("a malformed id resolves to null", (await loadAdminClientDetail("not-a-uuid")) === null);
  check(
    "an unknown id resolves to null",
    (await loadAdminClientDetail("00000000-0000-0000-0000-000000000000")) === null,
  );
  const ownerProfile = await userFor("admin@vardhmaninvestment.in");
  check(
    "the owner's own profile is not a client detail",
    (await loadAdminClientDetail(ownerProfile.id)) === null,
  );

  const docs = await loadDocumentRows();
  const { rows: totalDocs } = await pool.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM client_reports",
  );
  check("every document is listed", docs.length === totalDocs[0].n, `got ${docs.length}`);
  check(
    "each document names its client",
    docs.every((d) => d.client_name !== "Unknown client"),
  );
  check(
    "each document reports the client's download flag",
    docs.every((d) => typeof d.client_can_download === "boolean"),
  );
  check(
    "documents of a downloads-off client are flagged as locked",
    docs
      .filter((d) => d.client_email === "ananya.krishnan@example.in")
      .every((d) => d.client_can_download === false),
  );

  // ------------------------------------------------------------- settings ---
  section("Firm settings");
  const settings = await getAppSettings();
  check("the singleton row is readable", settings.singleton === true);
  check("it carries a support address", settings.support_email.includes("@"));
  const second = await pool
    .query("INSERT INTO app_settings (singleton) VALUES (true)")
    .then(() => null)
    .catch((e: { code?: string }) => e.code);
  check("a second settings row is impossible", second === "23505", `${second}`);

  // --------------------------------------------------------- data integrity ---
  section("Data integrity");
  const { rows: orphanProfiles } = await pool.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM profiles p LEFT JOIN users u ON u.id = p.id WHERE u.id IS NULL",
  );
  check("no profile without a user row", orphanProfiles[0].n === 0, `${orphanProfiles[0].n}`);

  const { rows: missingPerms } = await pool.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM profiles p LEFT JOIN client_permissions cp ON cp.client_id = p.id WHERE p.role = 'client' AND cp.client_id IS NULL",
  );
  check("every client has a permissions row", missingPerms[0].n === 0, `${missingPerms[0].n}`);

  const { rows: badPan } = await pool.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM profiles WHERE pan_masked IS NOT NULL AND pan_masked !~ '^[A-Z]{5}[*]{4}[A-Z]$'",
  );
  check("stored PANs are masked", badPan[0].n === 0, `${badPan[0].n} unmasked`);

  const { rows: hashes } = await pool.query<{ n: number }>(
    "SELECT count(*)::int AS n FROM users WHERE password_hash NOT LIKE '$2%'",
  );
  check("passwords are bcrypt hashes, never plaintext", hashes[0].n === 0, `${hashes[0].n}`);

  process.exit(finish("data-layer checks") === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("\nVerification error:", err?.message ?? err);
  process.exit(1);
});
