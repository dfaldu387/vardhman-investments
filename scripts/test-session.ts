/**
 * Shared helpers for the verify scripts.
 *
 * Authorization no longer lives in the database — the Supabase build enforced
 * it with RLS, so a test could sign in as a real user and let Postgres refuse
 * the row. The PostgreSQL build has no RLS at all (see scripts/pg-schema.sql);
 * every rule is in application code. So these scripts assert it where it now
 * lives: over HTTP, as a signed-in user, and in the loader functions.
 *
 * The cookie is sealed exactly as signInAction seals it, so nothing is forged —
 * the same secret, the same payload shape, the same library.
 */
import { sealData } from "iron-session";
import { Pool } from "pg";
import { config } from "dotenv";

config({ path: ".env.local" });
config({ path: ".env" });

export const pool = new Pool({ connectionString: process.env.DATABASE_URL });

export const SESSION_COOKIE = "vi_session";

export interface SeededUser {
  id: string;
  email: string;
  full_name: string;
  role: "admin" | "client";
}

export async function userFor(email: string): Promise<SeededUser> {
  const { rows } = await pool.query<SeededUser>(
    "SELECT id, email, full_name, role FROM profiles WHERE email = $1",
    [email.toLowerCase()],
  );
  if (!rows[0]) {
    throw new Error(
      `No profile for ${email}. Run:  npx tsx scripts/pg-seed.ts && npx tsx scripts/pg-seed-holdings.ts`,
    );
  }
  return rows[0];
}

/** The sealed cookie *value* for this user, without the `name=` prefix. */
export async function sealedFor(email: string): Promise<string> {
  const user = await userFor(email);
  return sealData(
    { userId: user.id, role: user.role },
    { password: process.env.SESSION_SECRET! },
  );
}

/** The full Cookie header a browser would send after signing in as this user. */
export async function cookieFor(email: string): Promise<string> {
  return `${SESSION_COOKIE}=${await sealedFor(email)}`;
}

/** A sealed cookie for a session that points at no real profile. */
export async function cookieForMissingUser(): Promise<string> {
  const sealed = await sealData(
    { userId: "00000000-0000-0000-0000-000000000000", role: "admin" },
    { password: process.env.SESSION_SECRET! },
  );
  return `${SESSION_COOKIE}=${sealed}`;
}

export function reporter() {
  let failures = 0;
  return {
    check(name: string, pass: boolean, detail = "") {
      console.log(`  ${pass ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
      if (!pass) failures += 1;
    },
    section(title: string) {
      console.log(`\n${title}`);
    },
    finish(label: string) {
      console.log(
        failures === 0
          ? `\nAll ${label} passed.\n`
          : `\n${failures} check(s) FAILED.\n`,
      );
      return failures;
    },
  };
}
