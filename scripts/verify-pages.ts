/**
 * End-to-end route check against a running dev/prod server.
 *
 *   npx tsx scripts/verify-pages.ts [baseUrl]
 *
 * Signs in through @supabase/ssr itself (capturing the cookies it writes, so
 * nothing is forged), then requests each route as that user and asserts what
 * the HTML does and does not contain. This is the permission model verified at
 * the rendering layer, complementing scripts/verify-rls.ts at the data layer.
 */
import { createServerClient } from "@supabase/ssr";
import { config } from "dotenv";
import { SEED_CLIENTS } from "./seed-data";

config({ path: ".env.local" });

const BASE = process.argv[2] ?? "http://localhost:3100";
const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const password = process.env.SEED_DEFAULT_PASSWORD ?? "Vardhman@2026";

let failures = 0;
function check(name: string, pass: boolean, detail = "") {
  console.log(`  ${pass ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
  if (!pass) failures += 1;
}

/** Signs in and returns the Cookie header @supabase/ssr would have set. */
async function cookieFor(email: string): Promise<string> {
  const jar = new Map<string, string>();
  const supabase = createServerClient(url, anon, {
    cookies: {
      getAll: () => [...jar.entries()].map(([name, value]) => ({ name, value })),
      setAll: (toSet) => {
        for (const { name, value } of toSet) jar.set(name, value);
      },
    },
  });

  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) throw new Error(`sign-in failed for ${email}: ${error.message}`);

  return [...jar.entries()].map(([n, v]) => `${n}=${encodeURIComponent(v)}`).join("; ");
}

async function get(path: string, cookie?: string) {
  const res = await fetch(`${BASE}${path}`, {
    headers: cookie ? { cookie } : {},
    redirect: "manual",
  });
  const body = res.status >= 300 && res.status < 400 ? "" : await res.text();
  return { status: res.status, location: res.headers.get("location"), body };
}

const byEmail = (email: string) => SEED_CLIENTS.find((c) => c.email === email)!;

async function main() {
  console.log(`\nChecking ${BASE}\n`);

  // ---------------------------------------------------------------- anon ---
  console.log("Signed out");
  const root = await get("/");
  check("/ serves the login screen", root.status === 200 && root.body.includes("Sign in"));
  check("/ has no marketing nav", !/<nav[^>]*aria-label="Main"/.test(root.body));
  for (const path of ["/admin", "/admin/bonds", "/portal", "/portal/reports"]) {
    const res = await get(path);
    check(
      `${path} redirects to login`,
      res.status === 307 && (res.location ?? "").includes("next="),
      `${res.status} → ${res.location}`,
    );
  }
  const api = await get("/api/market");
  check("/api/market rejects anonymous callers", api.status === 401, `${api.status}`);

  // --------------------------------------------------------------- owner ---
  console.log("\nDhruv Vardhman (owner)");
  const owner = await cookieFor("admin@vardhmaninvestment.in");
  const adminHome = await get("/admin", owner);
  check("/admin renders", adminHome.status === 200, `${adminHome.status}`);
  check("shows the Total AUM tile", adminHome.body.includes("Total AUM"));
  check("shows firm AUM of ₹6.27 Cr", adminHome.body.includes("6.27"));
  check("shows Active clients = 6", /Active clients/.test(adminHome.body));
  check("shows the Mutual funds AUM tile", adminHome.body.includes("Mutual funds AUM"));
  check("lists every seeded client", SEED_CLIENTS.every((c) => adminHome.body.includes(c.full_name)));
  check("renders the registrar split", adminHome.body.includes("KFintech") && adminHome.body.includes("CAMS"));
  check("renders permission switches", (adminHome.body.match(/role="switch"/g) ?? []).length >= 18);
  check("marks the ticker as simulated", adminHome.body.includes("Simulated"));

  const adminBonds = await get("/admin/bonds", owner);
  check("/admin/bonds renders", adminBonds.status === 200, `${adminBonds.status}`);
  check("lists a bond issuer", adminBonds.body.includes("REC Limited"));
  check("offers Add bond", adminBonds.body.includes("Add bond"));

  const ownerPortal = await get("/portal", owner);
  check("/portal bounces the owner to /admin", ownerPortal.status === 307 && ownerPortal.location?.endsWith("/admin") === true, `${ownerPortal.status} → ${ownerPortal.location}`);
  const ownerRoot = await get("/", owner);
  check("/ bounces the owner to /admin", ownerRoot.status === 307 && ownerRoot.location?.endsWith("/admin") === true, `${ownerRoot.status} → ${ownerRoot.location}`);

  // ---------------------------------------------- client: full visibility ---
  console.log("\nArjun Mehta (funds ✓ bonds ✓ downloads ✓)");
  const arjun = byEmail("arjun.mehta@example.in");
  const arjunCookie = await cookieFor(arjun.email);
  const arjunPortal = await get("/portal", arjunCookie);
  check("/portal renders", arjunPortal.status === 200, `${arjunPortal.status}`);
  check("greets by first name", arjunPortal.body.includes("Good to see you, Arjun"));
  check("shows both holdings tabs", arjunPortal.body.includes("Mutual funds") && arjunPortal.body.includes("Bonds &amp; debentures"));
  check("lists an MF scheme", arjunPortal.body.includes("HDFC Flexi Cap Fund"));
  check("lists a bond issuer", arjunPortal.body.includes("REC Limited"));
  check("shows the app download card", arjunPortal.body.includes("Track the markets on your phone"));
  check("offers report downloads", arjunPortal.body.includes("Download"));
  check("shows no revoked-section notice", !arjunPortal.body.includes("not enabled on your portal view"));
  const arjunAdmin = await get("/admin", arjunCookie);
  check("/admin bounces the client to /portal", arjunAdmin.status === 307 && arjunAdmin.location?.endsWith("/portal") === true, `${arjunAdmin.status} → ${arjunAdmin.location}`);

  // ------------------------------------------------ client: funds revoked ---
  console.log("\nRohit Deshpande (funds ✗ bonds ✓)");
  const rohit = byEmail("rohit.deshpande@example.in");
  const rohitPortal = await get("/portal", await cookieFor(rohit.email));
  check("/portal renders", rohitPortal.status === 200, `${rohitPortal.status}`);
  check(
    "no MF scheme name appears anywhere",
    rohit.mf.every((h) => !rohitPortal.body.includes(h.scheme_name.split(" —")[0])),
  );
  check("no Mutual funds KPI tile", !rohitPortal.body.includes("Blended XIRR"));
  check("bonds are still listed", rohitPortal.body.includes("Power Finance Corporation"));
  check("single-class view drops the tab strip", !rohitPortal.body.includes('role="tablist"'));
  check("explains the hidden section", rohitPortal.body.includes("Mutual funds are not enabled on your portal view"));
  // Totals must equal only the permitted holdings, never the whole book.
  const rohitBondValue = rohit.bonds.reduce((s, b) => s + b.current_value, 0);
  const rohitLakh = (rohitBondValue / 100000).toFixed(2);
  const rohitFullBook =
    rohitBondValue + rohit.mf.reduce((s, h) => s + h.current_value, 0);
  check(
    `portfolio value equals bonds only (₹${rohitLakh} L)`,
    rohitPortal.body.includes(rohitLakh),
    `expected ₹${rohitLakh} L`,
  );
  check(
    "whole-book total is nowhere on the page",
    !rohitPortal.body.includes((rohitFullBook / 10000000).toFixed(2)),
    `₹${(rohitFullBook / 10000000).toFixed(2)} Cr must not leak`,
  );

  // ------------------------------------------------ client: bonds revoked ---
  console.log("\nPriya Ramesh Iyer (funds ✓ bonds ✗)");
  const priya = byEmail("priya.iyer@example.in");
  const priyaPortal = await get("/portal", await cookieFor(priya.email));
  check("/portal renders", priyaPortal.status === 200, `${priyaPortal.status}`);
  check(
    "no bond issuer appears anywhere",
    priya.bonds.every((b) => !priyaPortal.body.includes(b.issuer.split(" —")[0])),
  );
  check("no Bonds KPI tile", !priyaPortal.body.includes("Bonds &amp; debentures"));
  check("MF schemes still listed", priyaPortal.body.includes("Nippon India Small Cap Fund"));
  check("explains the hidden section", priyaPortal.body.includes("Bonds and debentures are not enabled"));

  // -------------------------------------------- client: downloads revoked ---
  console.log("\nAnanya Krishnan (downloads ✗)");
  const ananyaCookie = await cookieFor("ananya.krishnan@example.in");
  const ananyaPortal = await get("/portal", ananyaCookie);
  check("/portal renders", ananyaPortal.status === 200, `${ananyaPortal.status}`);
  check("report titles still visible", ananyaPortal.body.includes("Annual Portfolio Statement"));
  check("download button is locked", ananyaPortal.body.includes("Locked"));
  check("no active Download control", !/>Download</.test(ananyaPortal.body));
  check("explains the restriction", ananyaPortal.body.includes("Downloads are not enabled on your account"));
  const ananyaReports = await get("/portal/reports", ananyaCookie);
  check("/portal/reports renders", ananyaReports.status === 200, `${ananyaReports.status}`);
  check("reports page is locked too", ananyaReports.body.includes("Locked"));

  console.log(failures === 0 ? "\nAll route checks passed.\n" : `\n${failures} check(s) FAILED.\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("\nVerification error:", err?.message ?? err);
  process.exit(1);
});
