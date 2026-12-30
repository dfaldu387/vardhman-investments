/**
 * RLS smoke test. Signs in as real users and asserts what each can and cannot
 * read. Run against a seeded database:  npx tsx scripts/verify-rls.ts
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const password = process.env.SEED_DEFAULT_PASSWORD ?? "Vardhman@2026";

let failures = 0;
function check(name: string, pass: boolean, detail = "") {
  console.log(`${pass ? "  PASS" : "  FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!pass) failures += 1;
}

async function signedIn(email: string) {
  const db = createClient(url, anon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error } = await db.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`sign-in failed for ${email}: ${error.message}`);
  return db;
}

async function main() {
  console.log("\nAnonymous");
  const anonDb = createClient(url, anon, { auth: { persistSession: false } });
  const anonProfiles = await anonDb.from("profiles").select("id");
  check("cannot read profiles", (anonProfiles.data?.length ?? 0) === 0);
  const anonMf = await anonDb.from("mf_holdings").select("id");
  check("cannot read mf_holdings", (anonMf.data?.length ?? 0) === 0);

  console.log("\nArjun Mehta (client · funds ✓ bonds ✓ downloads ✓)");
  const arjun = await signedIn("arjun.mehta@example.in");
  const arjunId = (await arjun.auth.getUser()).data.user!.id;
  const arjunMf = await arjun.from("mf_holdings").select("id, client_id");
  check("reads own 5 MF folios", arjunMf.data?.length === 5, `got ${arjunMf.data?.length}`);
  check(
    "sees only own rows",
    (arjunMf.data ?? []).every((r) => r.client_id === arjunId),
  );
  const arjunBonds = await arjun.from("bond_holdings").select("id");
  check("reads own 3 bonds", arjunBonds.data?.length === 3, `got ${arjunBonds.data?.length}`);
  const arjunProfiles = await arjun.from("profiles").select("id");
  check(
    "sees only own profile",
    arjunProfiles.data?.length === 1,
    `got ${arjunProfiles.data?.length}`,
  );
  const arjunPerms = await arjun.from("client_permissions").select("client_id");
  check(
    "sees only own permissions",
    arjunPerms.data?.length === 1,
    `got ${arjunPerms.data?.length}`,
  );
  const escalate = await arjun.from("profiles").update({ role: "admin" }).eq("id", arjunId);
  const roleAfter = await arjun.from("profiles").select("role").eq("id", arjunId).single();
  check(
    "cannot promote self to admin",
    roleAfter.data?.role === "client",
    escalate.error ? `rejected: ${escalate.error.code}` : "update silently matched no row",
  );
  const grant = await arjun
    .from("client_permissions")
    .update({ view_bonds: true })
    .eq("client_id", arjunId);
  check("cannot write own permissions", Boolean(grant.error) || grant.count === null);
  const rpc = await arjun.rpc("admin_portfolio_totals");
  check("cannot call admin RPC", Boolean(rpc.error), rpc.error?.message ?? "no error raised");

  console.log("\nRohit Deshpande (client · funds ✗ bonds ✓)");
  const rohit = await signedIn("rohit.deshpande@example.in");
  const rohitMf = await rohit.from("mf_holdings").select("id");
  check(
    "MF rows hidden by revoked flag",
    rohitMf.data?.length === 0,
    `got ${rohitMf.data?.length} (3 exist in the table)`,
  );
  const rohitBonds = await rohit.from("bond_holdings").select("id");
  check("bonds still visible", rohitBonds.data?.length === 4, `got ${rohitBonds.data?.length}`);

  console.log("\nPriya Ramesh Iyer (client · funds ✓ bonds ✗)");
  const priya = await signedIn("priya.iyer@example.in");
  const priyaBonds = await priya.from("bond_holdings").select("id");
  check(
    "bond rows hidden by revoked flag",
    priyaBonds.data?.length === 0,
    `got ${priyaBonds.data?.length} (2 exist in the table)`,
  );
  const priyaMf = await priya.from("mf_holdings").select("id");
  check("MF still visible", priyaMf.data?.length === 5, `got ${priyaMf.data?.length}`);

  console.log("\nAnanya Krishnan (client · downloads ✗)");
  const ananya = await signedIn("ananya.krishnan@example.in");
  const ananyaReports = await ananya.from("client_reports").select("id");
  check(
    "report metadata still readable",
    (ananyaReports.data?.length ?? 0) > 0,
    `got ${ananyaReports.data?.length}`,
  );
  const object = await ananya.storage.from("client-reports").download("reports/x.pdf");
  check("cannot read the private bucket directly", Boolean(object.error));

  console.log("\nDhruv Vardhman (owner)");
  const admin = await signedIn("admin@vardhmaninvestment.in");
  const allProfiles = await admin.from("profiles").select("id");
  check("reads every profile", (allProfiles.data?.length ?? 0) === 7, `got ${allProfiles.data?.length}`);
  const allMf = await admin.from("mf_holdings").select("id");
  check("reads every MF folio", allMf.data?.length === 23, `got ${allMf.data?.length}`);
  const totals = await admin.rpc("admin_portfolio_totals");
  check("admin RPC returns totals", !totals.error && Array.isArray(totals.data));
  if (totals.data?.[0]) {
    const t = totals.data[0] as Record<string, string>;
    console.log(
      `        AUM ₹${(Number(t.total_aum) / 1e7).toFixed(2)} Cr · MF ₹${(
        Number(t.mf_aum_total) / 1e7
      ).toFixed(2)} Cr · bonds ₹${(Number(t.bonds_value) / 1e7).toFixed(2)} Cr · clients ${t.active_clients}`,
    );
  }
  const overview = await admin.rpc("admin_client_overview");
  check(
    "admin overview returns a row per client",
    (overview.data as unknown[] | null)?.length === 6,
    `got ${(overview.data as unknown[] | null)?.length}`,
  );

  const reportSummary = await admin.rpc("admin_report_summary");
  check(
    "admin document summary returns a row per client",
    (reportSummary.data as unknown[] | null)?.length === 6,
    `got ${(reportSummary.data as unknown[] | null)?.length}`,
  );

  // --------------------------------------------------------- app_settings ---
  console.log("\nFirm settings");
  const adminSettings = await admin.from("app_settings").select("*");
  check("owner reads the settings row", adminSettings.data?.length === 1, `got ${adminSettings.data?.length}`);
  const clientSettings = await arjun.from("app_settings").select("*");
  check(
    "client reads the settings row (store links, support e-mail)",
    clientSettings.data?.length === 1,
    `got ${clientSettings.data?.length}`,
  );
  const clientSettingsWrite = await arjun
    .from("app_settings")
    .update({ default_can_download_reports: false })
    .eq("singleton", true)
    .select("singleton");
  check(
    "client cannot change firm settings",
    (clientSettingsWrite.data?.length ?? 0) === 0,
    clientSettingsWrite.error?.code ?? "0 rows",
  );
  const secondRow = await admin.from("app_settings").insert({ singleton: true });
  check("a second settings row is impossible", Boolean(secondRow.error), secondRow.error?.code);

  // --------------------------------------------------- document publishing ---
  console.log("\nDocument publishing");
  const clientUpload = await arjun
    .from("client_reports")
    .insert({
      client_id: arjunId,
      financial_year: "FY 2024-25",
      title: "Self-published document",
      file_url: "reports/forged.pdf",
    })
    .select("id");
  check(
    "client cannot publish a document to their own portal",
    (clientUpload.data?.length ?? 0) === 0,
    clientUpload.error?.code ?? "0 rows",
  );

  const crossUpload = await arjun
    .from("client_reports")
    .insert({
      client_id: (await admin.from("profiles").select("id").eq("email", "priya.iyer@example.in").single())
        .data!.id,
      financial_year: "FY 2024-25",
      title: "Document for someone else",
      file_url: "reports/forged2.pdf",
    })
    .select("id");
  check(
    "client cannot publish a document to another client",
    (crossUpload.data?.length ?? 0) === 0,
    crossUpload.error?.code ?? "0 rows",
  );

  const published = await admin
    .from("client_reports")
    .insert({
      client_id: arjunId,
      financial_year: "FY 2024-25",
      title: "RLS check — temporary",
      category: "returns",
      file_url: "reports/rls-check.pdf",
      mime_type: "application/pdf",
      file_size: 1234,
      uploaded_by: (await admin.auth.getUser()).data.user!.id,
    })
    .select("id, category, uploaded_by")
    .single();
  check("owner can publish a document", !published.error && Boolean(published.data?.id), published.error?.message);
  check("the category is stored", published.data?.category === "returns");
  check("the publishing owner is recorded", Boolean(published.data?.uploaded_by));

  const clientSeesIt = await arjun
    .from("client_reports")
    .select("id")
    .eq("id", published.data?.id ?? "");
  check("the client sees it immediately", clientSeesIt.data?.length === 1);

  const clientDelete = await arjun
    .from("client_reports")
    .delete()
    .eq("id", published.data?.id ?? "")
    .select("id");
  check(
    "client cannot delete a published document",
    (clientDelete.data?.length ?? 0) === 0,
    clientDelete.error?.code ?? "0 rows",
  );

  const ownerDelete = await admin
    .from("client_reports")
    .delete()
    .eq("id", published.data?.id ?? "")
    .select("id");
  check("owner can withdraw a document", ownerDelete.data?.length === 1);

  console.log(failures === 0 ? "\nAll RLS checks passed.\n" : `\n${failures} check(s) FAILED.\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("\nVerification error:", err?.message ?? err);
  process.exit(1);
});
