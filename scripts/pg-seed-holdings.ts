/**
 * Seeds MF holdings, bond holdings, client permissions and report metadata.
 * Run after pg-seed.ts (users/profiles must exist first).
 *
 *   npx tsx scripts/pg-seed-holdings.ts
 */
import fs from "node:fs";
import path from "node:path";
import { Pool } from "pg";
import { config } from "dotenv";
import { SEED_CLIENTS } from "./seed-data";
import { buildPdf } from "./make-pdf";

config({ path: ".env.local" });
config({ path: ".env" });

const pool = new Pool({ connectionString: process.env.DATABASE_URL });

/** Where the app serves documents from — see UPLOAD_DIR in src/lib/env.ts. */
const UPLOAD_DIR =
  process.env.UPLOAD_DIR ?? "/var/www/html/vardhman-investments/uploads";

async function seed() {
  const client = await pool.connect();

  try {
    await client.query("BEGIN");

    for (const sc of SEED_CLIENTS) {
      // Look up the profile id by email
      const { rows } = await client.query<{ id: string }>(
        "SELECT id FROM profiles WHERE email = $1",
        [sc.email.toLowerCase()],
      );
      if (!rows[0]) {
        console.warn(`⚠  Profile not found for ${sc.email} — run pg-seed.ts first`);
        continue;
      }
      const clientId = rows[0].id;

      // ---- permissions (upsert) ------------------------------------------------
      await client.query(
        `INSERT INTO client_permissions (client_id, view_mutual_funds, view_bonds, can_download_reports)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (client_id) DO UPDATE SET
           view_mutual_funds    = EXCLUDED.view_mutual_funds,
           view_bonds           = EXCLUDED.view_bonds,
           can_download_reports = EXCLUDED.can_download_reports,
           updated_at           = now()`,
        [
          clientId,
          sc.permissions.view_mutual_funds,
          sc.permissions.view_bonds,
          sc.permissions.can_download_reports,
        ],
      );

      // ---- mf_holdings (clear then insert) ------------------------------------
      await client.query("DELETE FROM mf_holdings WHERE client_id = $1", [clientId]);
      for (const h of sc.mf) {
        await client.query(
          `INSERT INTO mf_holdings
             (client_id, source, scheme_name, folio_no, units, invested_amount, current_value, xirr)
           VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [
            clientId,
            h.source,
            h.scheme_name,
            h.folio_no,
            h.units,
            h.invested_amount,
            h.current_value,
            h.xirr,
          ],
        );
      }

      // ---- bond_holdings (clear then insert) ----------------------------------
      await client.query("DELETE FROM bond_holdings WHERE client_id = $1", [clientId]);
      for (const b of sc.bonds) {
        await client.query(
          `INSERT INTO bond_holdings
             (client_id, issuer, coupon_rate, maturity_date, invested_amount, current_value)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [clientId, b.issuer, b.coupon_rate, b.maturity_date, b.invested_amount, b.current_value],
        );
      }

      // ---- client_reports (upsert by unique key) ------------------------------
      // A placeholder PDF is written for each document, so the download route
      // has real bytes to serve. Metadata without a file on disk makes
      // /api/reports/[id]/download answer 404 and the whole path untestable.
      for (const r of sc.reports) {
        const pdf = buildPdf([
          { text: "Vardhman Investment", size: 20 },
          { text: r.title, size: 14 },
          { text: `${sc.full_name} · ${r.financial_year}`, size: 11 },
          { text: "", size: 11 },
          { text: "This is placeholder seed data, not a real statement.", size: 10 },
        ]);

        const absPath = path.join(UPLOAD_DIR, r.file_url);
        fs.mkdirSync(path.dirname(absPath), { recursive: true });
        fs.writeFileSync(absPath, pdf);

        await client.query(
          `INSERT INTO client_reports
             (client_id, financial_year, title, category, file_url, file_size, mime_type)
           VALUES ($1, $2, $3, $4, $5, $6, $7)
           ON CONFLICT (client_id, financial_year, category, title) DO UPDATE SET
             file_url  = EXCLUDED.file_url,
             file_size = EXCLUDED.file_size,
             mime_type = EXCLUDED.mime_type`,
          [
            clientId,
            r.financial_year,
            r.title,
            r.category,
            r.file_url,
            pdf.byteLength,
            "application/pdf",
          ],
        );
      }

      const mfCount = sc.mf.length;
      const bondCount = sc.bonds.length;
      const reportCount = sc.reports.length;
      console.log(
        `✓ ${sc.full_name.padEnd(26)} ${mfCount} MF  ${bondCount} bonds  ${reportCount} reports`,
      );
    }

    await client.query("COMMIT");
    console.log("\nHoldings seed complete.");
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
