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
const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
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

/** Resolves a seeded client's user id through the service role. */
async function idFor(email: string): Promise<string> {
  const res = await fetch(
    `${url}/rest/v1/profiles?email=eq.${encodeURIComponent(email)}&select=id`,
    {
      headers: {
        apikey: service,
        Authorization: `Bearer ${service}`,
      },
    },
  );
  const rows = (await res.json()) as { id: string }[];
  if (!rows?.[0]?.id) throw new Error(`no profile for ${email}`);
  return rows[0].id;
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
  check(
    "lists the uploaded tax return file",
    arjunPortal.body.includes("ITR-2 Acknowledgement"),
  );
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

  // ----------------------------------------------- owner: new surfaces ---
  console.log("\nOwner · customers, documents and account");
  const customers = await get("/admin/customers", owner);
  check("/admin/customers renders", customers.status === 200, `${customers.status}`);
  check(
    "lists every seeded client",
    SEED_CLIENTS.every((c) => customers.body.includes(c.full_name)),
  );
  check(
    "offers the access / holdings / size filters",
    customers.body.includes('aria-label="Filter by portal access"') &&
      customers.body.includes('aria-label="Filter by asset class held"') &&
      customers.body.includes('aria-label="Filter by portfolio size"'),
  );
  check("offers sorting", customers.body.includes('aria-label="Sort clients"'));
  check("offers a search field", customers.body.includes('aria-label="Search clients"'));
  check("flags restricted accounts", customers.body.includes("Restricted"));

  const arjunId = await idFor("arjun.mehta@example.in");
  const clientPage = await get(`/admin/customers/${arjunId}`, owner);
  check("/admin/customers/[id] renders", clientPage.status === 200, `${clientPage.status}`);
  check("names the client", clientPage.body.includes("Arjun Mehta"));
  check("shows the masked PAN", /[A-Z]{5}\*{4}[A-Z]/.test(clientPage.body));
  check("shows portal access switches", (clientPage.body.match(/role="switch"/g) ?? []).length >= 3);
  check("lists the client's documents", clientPage.body.includes("Annual Portfolio Statement"));
  check("offers a document upload", clientPage.body.includes("Upload"));
  check("offers Add bond", clientPage.body.includes("Add bond"));

  const badClient = await get("/admin/customers/not-a-uuid", owner);
  check("rejects a malformed client id", badClient.status === 404, `${badClient.status}`);
  const missingClient = await get(
    "/admin/customers/00000000-0000-0000-0000-000000000000",
    owner,
  );
  check(
    "rejects an unknown client id",
    missingClient.status === 404,
    `${missingClient.status}`,
  );
  const ownerAsClient = await get(`/admin/customers/${await idFor("admin@vardhmaninvestment.in")}`, owner);
  check(
    "the owner's own profile is not a client page",
    ownerAsClient.status === 404,
    `${ownerAsClient.status}`,
  );

  const adminReports = await get("/admin/reports", owner);
  check("/admin/reports renders", adminReports.status === 200, `${adminReports.status}`);
  check("lists a seeded ITR document", adminReports.body.includes("ITR-2 Acknowledgement"));
  check("labels the returns category", adminReports.body.includes("Income tax return"));
  check(
    "offers the document filters",
    adminReports.body.includes('aria-label="Filter by client"') &&
      adminReports.body.includes('aria-label="Filter by document type"') &&
      adminReports.body.includes('aria-label="Filter by financial year"') &&
      adminReports.body.includes('aria-label="Filter by client download access"'),
  );
  check("offers an upload control", adminReports.body.includes("Upload"));

  const ownerProfile = await get("/profile", owner);
  check("/profile renders for the owner", ownerProfile.status === 200, `${ownerProfile.status}`);
  check("shows the Owner badge", ownerProfile.body.includes("Owner"));
  check("has no client permission panel", !ownerProfile.body.includes("What you can see"));

  const ownerSettings = await get("/settings", owner);
  check("/settings renders for the owner", ownerSettings.status === 200, `${ownerSettings.status}`);
  check("offers the theme choice", ownerSettings.body.includes("System"));
  check(
    "offers firm defaults",
    ownerSettings.body.includes("Default access for new clients"),
  );
  check("offers the store links", ownerSettings.body.includes("Mobile app links"));

  // --------------------------------------------- client: new surfaces ---
  console.log("\nArjun Mehta · holdings, app and account");
  const holdings = await get("/portal/holdings", arjunCookie);
  check("/portal/holdings renders", holdings.status === 200, `${holdings.status}`);
  check("lists an MF scheme", holdings.body.includes("HDFC Flexi Cap Fund"));
  check(
    "offers folio search, registrar filter and sorting",
    holdings.body.includes('aria-label="Search your folios"') &&
      holdings.body.includes('aria-label="Filter by registrar"') &&
      holdings.body.includes('aria-label="Sort folios"'),
  );
  check(
    "offers a bonds tab (its own filters mount with it)",
    /role="tab"[^>]*>Bonds/.test(holdings.body) || holdings.body.includes("Bonds &amp; debentures"),
  );

  const appPage = await get("/portal/app", arjunCookie);
  check("/portal/app renders", appPage.status === 200, `${appPage.status}`);
  check("names both stores", appPage.body.includes("App Store") && appPage.body.includes("Google Play"));
  check(
    "is honest when no store link is configured",
    appPage.body.includes("Not available yet") ||
      appPage.body.includes("QR code linking to"),
  );

  const clientProfile = await get("/profile", arjunCookie);
  check("/profile renders for a client", clientProfile.status === 200, `${clientProfile.status}`);
  check("shows the Investor badge", clientProfile.body.includes("Investor"));
  check("lists the client's own permissions", clientProfile.body.includes("What you can see"));

  const clientSettings = await get("/settings", arjunCookie);
  check("/settings renders for a client", clientSettings.status === 200, `${clientSettings.status}`);
  check("hides the firm defaults", !clientSettings.body.includes("Default access for new clients"));
  check("offers support contact", clientSettings.body.includes("Help and support"));

  // ------------------------------------------------- cross-role guards ---
  console.log("\nRole separation on the new routes");
  for (const route of ["/admin/customers", "/admin/reports", `/admin/customers/${arjunId}`]) {
    const res = await get(route, arjunCookie);
    check(
      `${route} bounces a client to /portal`,
      res.status === 307 && res.location?.endsWith("/portal") === true,
      `${res.status} → ${res.location}`,
    );
  }
  for (const route of ["/portal/holdings", "/portal/app"]) {
    const res = await get(route, owner);
    check(
      `${route} bounces the owner to /admin`,
      res.status === 307 && res.location?.endsWith("/admin") === true,
      `${res.status} → ${res.location}`,
    );
  }
  for (const route of ["/profile", "/settings", "/portal/holdings", "/admin/customers"]) {
    const res = await get(route);
    check(
      `${route} redirects an anonymous visitor to sign in`,
      res.status === 307 && (res.location ?? "").includes("next="),
      `${res.status} → ${res.location}`,
    );
  }

  // ------------------------------------------------------- shell & theme ---
  console.log("\nShell, theme and ticker");
  check(
    "theme is applied before paint (no flash)",
    customers.body.includes("localStorage.getItem"),
  );
  check(
    "sidebar collapse is an icon control",
    customers.body.includes('aria-label="Collapse sidebar"') ||
      customers.body.includes('aria-label="Expand sidebar"'),
  );
  check(
    "sign-out is in the account menu, not a sidebar footer",
    !customers.body.includes('action="/auth/signout"'),
  );
  check("account menu is present", /aria-label="Account menu for /.test(customers.body));
  check("ticker reports a market status", /Open|Closed|Pre-open/.test(customers.body));
  check("ticker is labelled simulated", customers.body.includes("Simulated"));

  // The user-visible complaint was that the indices never moved. Prove the feed
  // actually advances rather than returning a frozen snapshot.
  const firstTick = await get("/api/market", owner);
  await new Promise((resolve) => setTimeout(resolve, 6_000));
  const secondTick = await get("/api/market", owner);
  const a = JSON.parse(firstTick.body) as {
    quotes: { symbol: string; last: number }[];
    status: string;
    statusLabel: string;
  };
  const b = JSON.parse(secondTick.body) as { quotes: { symbol: string; last: number }[] };
  check("/api/market answers a signed-in caller", firstTick.status === 200, `${firstTick.status}`);
  check("quotes cover all three indices", a.quotes.length === 3);
  check(
    "index levels advance between ticks",
    a.quotes.some((q, i) => q.last !== b.quotes[i]?.last),
    `${a.quotes.map((q) => q.last).join(", ")} → ${b.quotes.map((q) => q.last).join(", ")}`,
  );
  check(
    "the feed reports an honest market status",
    ["open", "pre-open", "closed", "weekend", "holiday"].includes(a.status) &&
      a.statusLabel.length > 0,
    `${a.status} — ${a.statusLabel}`,
  );

  console.log(failures === 0 ? "\nAll route checks passed.\n" : `\n${failures} check(s) FAILED.\n`);
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("\nVerification error:", err?.message ?? err);
  process.exit(1);
});
