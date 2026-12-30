/**
 * Seeds the Vardhman Investment PostgreSQL database with demo users.
 * Usage: npx tsx scripts/pg-seed.ts
 */
import { Pool } from "pg";
import bcrypt from "bcryptjs";
import { config } from "dotenv";

config({ path: ".env.local" });
config({ path: ".env" });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
const PASSWORD = process.env.SEED_DEFAULT_PASSWORD ?? "Vardhman@2026";

interface UserDef {
  email: string;
  full_name: string;
  phone?: string;
  pan_masked?: string;
  role: "admin" | "client";
}

const USERS: UserDef[] = [
  { email: "admin@vardhmaninvestment.in", full_name: "Vardhman Admin", role: "admin" },
  { email: "arjun.mehta@example.in", full_name: "Arjun Mehta", phone: "+91 98765 43210", pan_masked: "ABCDE1234F", role: "client" },
  { email: "priya.iyer@example.in", full_name: "Priya Iyer", phone: "+91 97654 32109", pan_masked: "FGHIJ5678K", role: "client" },
  { email: "rohit.deshpande@example.in", full_name: "Rohit Deshpande", phone: "+91 96543 21098", pan_masked: "LMNOP9012Q", role: "client" },
  { email: "ananya.krishnan@example.in", full_name: "Ananya Krishnan", phone: "+91 95432 10987", pan_masked: "RSTUV3456W", role: "client" },
  { email: "vikram.rathore@example.in", full_name: "Vikram Rathore", phone: "+91 94321 09876", pan_masked: "XYZAB7890C", role: "client" },
  { email: "meera.subramanian@example.in", full_name: "Meera Subramanian", phone: "+91 93210 98765", pan_masked: "DEFGH1234I", role: "client" },
];

async function seed() {
  const hash = await bcrypt.hash(PASSWORD, 12);
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    for (const u of USERS) {
      // Fix PAN masked format: must match ^[A-Z]{5}\*{4}[A-Z]$
      const pan = u.pan_masked
        ? `${u.pan_masked.slice(0, 5)}****${u.pan_masked.slice(-1)}`
        : null;

      // Upsert into users
      const { rows } = await client.query(
        `INSERT INTO users (email, password_hash)
         VALUES ($1, $2)
         ON CONFLICT (email) DO UPDATE SET password_hash = EXCLUDED.password_hash
         RETURNING id`,
        [u.email.toLowerCase(), hash],
      );
      const userId = rows[0].id;

      // Upsert into profiles
      await client.query(
        `INSERT INTO profiles (id, full_name, email, phone, pan_masked, role)
         VALUES ($1, $2, $3, $4, $5, $6)
         ON CONFLICT (id) DO UPDATE SET
           full_name = EXCLUDED.full_name,
           email = EXCLUDED.email,
           phone = EXCLUDED.phone,
           pan_masked = EXCLUDED.pan_masked,
           role = EXCLUDED.role`,
        [userId, u.full_name, u.email.toLowerCase(), u.phone ?? null, pan, u.role],
      );

      // Upsert client_permissions for clients
      if (u.role === "client") {
        await client.query(
          `INSERT INTO client_permissions (client_id) VALUES ($1)
           ON CONFLICT (client_id) DO NOTHING`,
          [userId],
        );
      }

      console.log(`✓ ${u.role.padEnd(6)} ${u.email}`);
    }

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
