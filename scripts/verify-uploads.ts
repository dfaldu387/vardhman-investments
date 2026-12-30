/**
 * Document publishing round trip.
 *
 *   npx tsx scripts/verify-uploads.ts [baseUrl]
 *
 * The Supabase version exercised a private bucket, an RLS-guarded metadata
 * insert and a 60-second signed URL. None of that exists any more: documents
 * are files under UPLOAD_DIR, and the only way to reach the bytes is
 * GET /api/reports/[id]/download, which checks the session, the owning client
 * and the can_download_reports flag itself.
 *
 * So the gate is now asserted where it lives — over HTTP, as each real user —
 * and the test publishes a document the way uploadReportAction does, reads it
 * back as its owner, confirms every other user is refused, and cleans up.
 */
import fs from "node:fs";
import path from "node:path";
import { config } from "dotenv";
import { buildPdf } from "./make-pdf";

config({ path: ".env.local" });
config({ path: ".env" });

import { cookieFor, pool, reporter, userFor } from "./test-session";

const BASE = process.argv[2] ?? "http://localhost:3100";
const UPLOAD_DIR =
  process.env.UPLOAD_DIR ?? "/var/www/html/vardhman-investments/uploads";

const { check, section, finish } = reporter();

/** Mirrors storageKey() in src/server/actions/reports.ts. */
function storageKey(clientId: string, fy: string, filename: string) {
  const ext = path.extname(filename).toLowerCase() || ".pdf";
  const stamp = Date.now();
  const rand = Math.random().toString(36).slice(2, 8);
  return `clients/${clientId}/${fy.replace(/\s+/g, "")}/${stamp}-${rand}${ext}`;
}

async function download(reportId: string, cookie?: string) {
  const res = await fetch(`${BASE}/api/reports/${reportId}/download`, {
    headers: cookie ? { cookie } : {},
    redirect: "manual",
  });
  const buf =
    res.status === 200 ? Buffer.from(await res.arrayBuffer()) : Buffer.alloc(0);
  return {
    status: res.status,
    type: res.headers.get("content-type"),
    disposition: res.headers.get("content-disposition"),
    cache: res.headers.get("cache-control"),
    buf,
  };
}

async function main() {
  console.log(`\nChecking ${BASE}`);
  console.log(`Upload dir: ${UPLOAD_DIR}\n`);

  const arjun = await userFor("arjun.mehta@example.in");      // downloads ON
  const ananya = await userFor("ananya.krishnan@example.in");  // downloads OFF
  const owner = await userFor("admin@vardhmaninvestment.in");

  const arjunCookie = await cookieFor(arjun.email);
  const ananyaCookie = await cookieFor(ananya.email);
  const ownerCookie = await cookieFor(owner.email);

  // ------------------------------------------------------------- publish ---
  section("Owner publishes a document");

  const pdf = buildPdf([
    { text: "Vardhman Investment", size: 20 },
    { text: "Verification document", size: 14 },
    { text: `Generated ${new Date().toISOString()}`, size: 10 },
  ]);
  const key = storageKey(arjun.id, "FY 2025-26", "verification.pdf");
  const absPath = path.join(UPLOAD_DIR, key);

  fs.mkdirSync(path.dirname(absPath), { recursive: true });
  fs.writeFileSync(absPath, pdf);
  check("the file lands under the upload directory", fs.existsSync(absPath));
  check(
    "it is not inside the web root",
    !path.resolve(absPath).includes(`${path.sep}public${path.sep}`),
  );
  check("it is a real PDF", pdf.subarray(0, 5).toString() === "%PDF-");

  const { rows: inserted } = await pool.query<{ id: string }>(
    `INSERT INTO client_reports
       (client_id, financial_year, title, category, file_url, file_size, mime_type, uploaded_by, note)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
     RETURNING id`,
    [
      arjun.id,
      "FY 2025-26",
      "Verification document",
      "returns",
      key,
      pdf.byteLength,
      "application/pdf",
      owner.id,
      "Written by scripts/verify-uploads.ts",
    ],
  );
  const reportId = inserted[0].id;
  check("metadata row is created", Boolean(reportId));

  const { rows: stored } = await pool.query<{
    file_size: number;
    uploaded_by: string;
    client_id: string;
  }>("SELECT file_size, uploaded_by, client_id FROM client_reports WHERE id = $1", [
    reportId,
  ]);
  check(
    "the recorded size matches the bytes on disk",
    Number(stored[0].file_size) === pdf.byteLength,
    `${stored[0].file_size} vs ${pdf.byteLength}`,
  );
  check("it records who published it", stored[0].uploaded_by === owner.id);
  check("it is attributed to the right client", stored[0].client_id === arjun.id);

  try {
    // ------------------------------------------------------ owner reads ---
    section("The owner can fetch it");
    const asOwner = await download(reportId, ownerCookie);
    check("owner download succeeds", asOwner.status === 200, `${asOwner.status}`);
    check("the bytes match exactly", asOwner.buf.equals(pdf));

    // ----------------------------------------------------- client reads ---
    section(`${arjun.full_name} (downloads ON) can fetch their own document`);
    const asArjun = await download(reportId, arjunCookie);
    check("download succeeds", asArjun.status === 200, `${asArjun.status}`);
    check("the bytes match exactly", asArjun.buf.equals(pdf), `${asArjun.buf.length} bytes`);
    check("served as a PDF", asArjun.type === "application/pdf", `${asArjun.type}`);
    check(
      "sent as an attachment with a readable name",
      (asArjun.disposition ?? "").includes("attachment") &&
        (asArjun.disposition ?? "").includes("verification-document"),
      `${asArjun.disposition}`,
    );
    check("not cacheable", (asArjun.cache ?? "").includes("no-store"), `${asArjun.cache}`);

    // ------------------------------------------------------ the refusals ---
    section("Everyone else is refused");

    const anon = await download(reportId);
    check("an anonymous caller gets 401", anon.status === 401, `${anon.status}`);
    check("and no bytes", anon.buf.length === 0);

    const other = await download(reportId, ananyaCookie);
    check(
      "another client gets 403, not the file",
      other.status === 403,
      `${other.status}`,
    );
    check("and no bytes", other.buf.length === 0);

    // Ananya's own document: she owns it, but downloads are off for her.
    const { rows: hers } = await pool.query<{ id: string }>(
      "SELECT id FROM client_reports WHERE client_id = $1 LIMIT 1",
      [ananya.id],
    );
    const herOwn = await download(hers[0].id, ananyaCookie);
    check(
      `${ananya.full_name} (downloads OFF) is refused her own document`,
      herOwn.status === 403,
      `${herOwn.status}`,
    );
    check("and receives no bytes", herOwn.buf.length === 0);
    check(
      "the owner can still fetch that same document",
      (await download(hers[0].id, ownerCookie)).status === 200,
    );

    // Flipping the flag is the only thing that changes the answer.
    await pool.query(
      "UPDATE client_permissions SET can_download_reports = true WHERE client_id = $1",
      [ananya.id],
    );
    const afterGrant = await download(hers[0].id, ananyaCookie);
    check(
      "granting the flag lets her through",
      afterGrant.status === 200,
      `${afterGrant.status}`,
    );
    await pool.query(
      "UPDATE client_permissions SET can_download_reports = false WHERE client_id = $1",
      [ananya.id],
    );
    check(
      "revoking it shuts her out again",
      (await download(hers[0].id, ananyaCookie)).status === 403,
    );

    // --------------------------------------------------- missing objects ---
    section("Missing and malformed references");
    check(
      "an unknown report id is 404",
      (await download("00000000-0000-0000-0000-000000000000", ownerCookie)).status === 404,
    );

    // Metadata whose file was removed must not 200 with an empty body.
    fs.rmSync(absPath);
    const gone = await download(reportId, arjunCookie);
    check("metadata without a file is 404", gone.status === 404, `${gone.status}`);
    check("and serves nothing", gone.buf.length === 0);
    fs.writeFileSync(absPath, pdf);
  } finally {
    // ------------------------------------------------------------ cleanup ---
    section("Withdrawal");
    await pool.query("DELETE FROM client_reports WHERE id = $1", [reportId]);
    if (fs.existsSync(absPath)) fs.rmSync(absPath);
    const { rows: left } = await pool.query<{ n: number }>(
      "SELECT count(*)::int AS n FROM client_reports WHERE id = $1",
      [reportId],
    );
    check("the metadata row is gone", left[0].n === 0);
    check("the file is gone", !fs.existsSync(absPath));
    check(
      "a withdrawn document is no longer downloadable",
      (await download(reportId, ownerCookie)).status === 404,
    );
  }

  process.exit(finish("document round-trip checks") === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("\nVerification error:", err?.message ?? err);
  process.exit(1);
});
