/**
 * Sign-out regression check.
 *
 *   npx tsx scripts/verify-signout.ts [baseUrl]
 *
 * Sign out broke once because `src/middleware.ts` treated every `/auth/*` path
 * as the sign-in page and redirected the POST before it reached the handler:
 * the session was never destroyed, and the user bounced straight back to the
 * dashboard. Nothing in the type system or the build catches that, so it is
 * asserted here instead.
 *
 * Models a real browser cookie jar — honouring Max-Age=0 deletions — because
 * replaying a cookie by hand would not reflect what a browser sends next.
 */
import { sealData } from "iron-session";
import { config } from "dotenv";
import { Pool } from "pg";
config({ path: ".env.local" });

const BASE = process.argv[2] ?? "http://localhost:3100";

/** Minimal cookie jar: applies Set-Cookie, honouring Max-Age=0 deletions. */
class Jar {
  private store = new Map<string, string>();
  header() {
    return [...this.store.entries()].map(([k, v]) => `${k}=${v}`).join("; ");
  }
  set(name: string, value: string) {
    this.store.set(name, value);
  }
  apply(setCookies: string[]) {
    for (const raw of setCookies) {
      const [pair, ...attrs] = raw.split(";").map((s) => s.trim());
      const eq = pair.indexOf("=");
      const name = pair.slice(0, eq);
      const value = pair.slice(eq + 1);
      const expired =
        attrs.some((a) => /^max-age=0$/i.test(a)) ||
        attrs.some((a) => /^expires=thu, 01 jan 1970/i.test(a)) ||
        value === "";
      if (expired) this.store.delete(name);
      else this.store.set(name, value);
    }
  }
  has(name: string) {
    return this.store.has(name);
  }
}

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

/** Mints the same sealed cookie signInAction would, so no UI driving is needed. */
async function cookieFor(email: string): Promise<string> {
  const { rows } = await pool.query(
    "select id, role from public.profiles where email = $1",
    [email],
  );
  if (!rows[0]) throw new Error(`no profile for ${email} — run scripts/pg-seed.ts`);
  return sealData(
    { userId: rows[0].id, role: rows[0].role },
    { password: process.env.SESSION_SECRET! },
  );
}

async function main() {
  const sealed = await cookieFor("admin@vardhmaninvestment.in");

  const jar = new Jar();
  jar.set("vi_session", sealed);

  const before = await fetch(`${BASE}/admin`, {
    headers: { cookie: jar.header() },
    redirect: "manual",
  });
  console.log(`  /admin while signed in       → ${before.status}`);

  const out = await fetch(`${BASE}/auth/signout`, {
    method: "POST",
    headers: { cookie: jar.header() },
    redirect: "manual",
  });
  const setCookies = out.headers.getSetCookie?.() ?? [];
  jar.apply(setCookies);
  console.log(
    `  POST /auth/signout           → ${out.status} → ${out.headers.get("location")}`,
  );
  console.log(`  Set-Cookie                   → ${setCookies.join(" | ") || "NONE"}`);
  console.log(`  cookie still in the jar?     → ${jar.has("vi_session") ? "YES" : "no"}`);

  // What the browser actually sends on the next request.
  const after = await fetch(`${BASE}/admin`, {
    headers: jar.header() ? { cookie: jar.header() } : {},
    redirect: "manual",
  });
  console.log(
    `  /admin after sign-out        → ${after.status}${
      after.headers.get("location") ? ` → ${after.headers.get("location")}` : ""
    }`,
  );

  const landing = await fetch(`${BASE}/`, {
    headers: jar.header() ? { cookie: jar.header() } : {},
    redirect: "manual",
  });
  console.log(`  / after sign-out             → ${landing.status} (200 = login screen)`);

  // GET must not be able to sign anyone out — a prefetch or link preview would.
  const jar2 = new Jar();
  jar2.set("vi_session", sealed);
  const viaGet = await fetch(`${BASE}/auth/signout`, {
    headers: { cookie: jar2.header() },
    redirect: "manual",
  });
  jar2.apply(viaGet.headers.getSetCookie?.() ?? []);
  console.log(
    `  GET /auth/signout            → ${viaGet.status}, session destroyed? ${
      jar2.has("vi_session") ? "no (correct)" : "YES — prefetch hazard"
    }`,
  );

  let failures = 0;
  const ok =
    out.status === 303 &&
    !jar.has("vi_session") &&
    after.status === 307 &&
    landing.status === 200 &&
    jar2.has("vi_session");
  if (!ok) failures += 1;
  console.log(`\n  VERDICT: sign-out ${ok ? "WORKS" : "is still broken"}`);

  // The fix narrowed the middleware's "bounce signed-in visitors" branch from
  // every /auth/* path to the sign-in page alone. Re-assert the rest of the
  // routing matrix so that narrowing did not open anything up.
  console.log("\nRoute guards");

  const clientCookie = await cookieFor("arjun.mehta@example.in");

  const cases: [string, string | null, string, number, string | null][] = [
    ["owner",     sealed,       "/admin",           200, null],
    ["owner",     sealed,       "/admin/customers", 200, null],
    ["owner",     sealed,       "/portal",          307, "/admin"],
    ["owner",     sealed,       "/",                307, "/admin"],
    ["owner",     sealed,       "/profile",         200, null],
    ["client",    clientCookie, "/portal",          200, null],
    ["client",    clientCookie, "/portal/holdings", 200, null],
    ["client",    clientCookie, "/admin",           307, "/portal"],
    ["client",    clientCookie, "/admin/customers", 307, "/portal"],
    ["client",    clientCookie, "/",                307, "/portal"],
    ["client",    clientCookie, "/settings",        200, null],
    ["anonymous", null,         "/",                200, null],
    ["anonymous", null,         "/admin",           307, "/?next=%2Fadmin"],
    ["anonymous", null,         "/portal",          307, "/?next=%2Fportal"],
    ["anonymous", null,         "/profile",         307, "/?next=%2Fprofile"],
  ];

  for (const [who, cookie, path, expectStatus, expectLocation] of cases) {
    const res = await fetch(`${BASE}${path}`, {
      headers: cookie ? { cookie: `vi_session=${cookie}` } : {},
      redirect: "manual",
    });
    const location = res.headers.get("location");
    const locationOk =
      expectLocation === null || (location ?? "").endsWith(expectLocation);
    const pass = res.status === expectStatus && locationOk;
    if (!pass) failures += 1;
    console.log(
      `  ${pass ? "PASS" : "FAIL"}  ${who.padEnd(9)} ${path.padEnd(18)} → ${res.status}${
        location ? ` → ${location}` : ""
      }${pass ? "" : `  (expected ${expectStatus}${expectLocation ? ` → …${expectLocation}` : ""})`}`,
    );
  }

  console.log(
    failures === 0
      ? "\nAll sign-out and routing checks passed.\n"
      : `\n${failures} check(s) FAILED.\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
}
main().finally(() => pool.end());
