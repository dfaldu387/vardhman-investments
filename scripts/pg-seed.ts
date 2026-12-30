/**
 * Seeds the Vardhman Investment PostgreSQL database with demo accounts.
 *
 *   npx tsx scripts/pg-seed.ts
 *
 * The roster comes from scripts/seed-data.ts — the same module the holdings
 * seeder and the verify scripts read. It used to be duplicated here with
 * different names ("Priya Iyer" against "Priya Ramesh Iyer"), which drifted
 * apart and broke every assertion that matched on a client's name.
 *
 * Idempotent: re-running updates the existing rows rather than failing.
 */
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import { config } from "dotenv";
import { SEED_ADMIN, SEED_CLIENTS } from "./seed-data";

config({ path: ".env.local" });
config({ path: ".env" });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const PASSWORD = process.env.SEED_DEFAULT_PASSWORD ?? "Vardhman@2026";

interface UserDef {
  email: string;
  full_name: string;
  phone?: string | null;
  pan_masked?: string | null;
  role: "admin" | "client";
}

const USERS: UserDef[] = [
  { ...SEED_ADMIN, role: "admin" },
  ...SEED_CLIENTS.map((c) => ({
    email: c.email,
    full_name: c.full_name,
    phone: c.phone,
    pan_masked: c.pan_masked,
    role: "client" as const,
  })),
];

async function seed() {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    const passwordHash = await bcrypt.hash(PASSWORD, 10);

    for (const user of USERS) {
      const email = user.email.toLowerCase();

      const { rows } = await client.query<{ id: string }>(
        `INSERT INTO users (email, password_hash)
         VALUES ($1, $2)
         ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
         RETURNING id`,
        [email, passwordHash],
      );
      const id = rows[0].id;

      await client.query(
        `INSERT INTO profiles (id, full_name, email, phone, pan_masked, role)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE SET
           full_name  = EXCLUDED.full_name,
           email      = EXCLUDED.email,
           phone      = EXCLUDED.phone,
           pan_masked = EXCLUDED.pan_masked,
           role       = EXCLUDED.role,
           updated_at = now()`,
        [id, user.full_name, email, user.phone ?? null, user.pan_masked ?? null, user.role],
      );

      console.log(`✓ ${user.role.padEnd(6)} ${email}`);
    }

    // Firm settings are a single row; handle_new_user equivalents read it.
    await client.query(
      `INSERT INTO app_settings (singleton) VALUES (true) ON CONFLICT (singleton) DO NOTHING`,
    );

    await client.query("COMMIT");
    console.log(`\nAll accounts seeded. Password: ${PASSWORD}`);
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
    await pool.end();
  }
}

seed().catch((err) => {
  console.error(err);
  process.exit(1);
});
