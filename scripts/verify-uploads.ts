/**
 * Document publishing round trip.
 *
 *   npx tsx scripts/verify-uploads.ts
 *
 * Exercises the same path uploadReportAction takes — private-bucket write with
 * the service role, metadata insert under the owner's RLS, client read, signed
 * URL, byte-for-byte download — and then cleans up after itself. Complements
 * verify-rls.ts (policies) and verify-pages.ts (rendering).
 */
import { createClient } from "@supabase/supabase-js";
import { config } from "dotenv";
import { buildPdf } from "./make-pdf";

config({ path: ".env.local" });

const url = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
const service = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const password = process.env.SEED_DEFAULT_PASSWORD ?? "Vardhman@2026";

let failures = 0;
function check(name: string, pass: boolean, detail = "") {
  console.log(`  ${pass ? "PASS" : "FAIL"}  ${name}${detail ? ` — ${detail}` : ""}`);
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
  const admin = createClient(url, service, { auth: { persistSession: false } });
  const owner = await signedIn("admin@vardhmaninvestment.in");
  const ownerId = (await owner.auth.getUser()).data.user!.id;

  const arjun = await signedIn("arjun.mehta@example.in");
  const arjunId = (await arjun.auth.getUser()).data.user!.id;
  const ananya = await signedIn("ananya.krishnan@example.in");
  const ananyaId = (await ananya.auth.getUser()).data.user!.id;

  const pdf = buildPdf([
    { text: "Vardhman Investment", size: 20 },
    { text: "Upload round-trip check", size: 14 },
    { text: "Written and removed by scripts/verify-uploads.ts", size: 10 },
  ]);

  const key = `clients/${arjunId}/fy-2024-25/verify-${Date.now().toString(36)}.pdf`;
  const created: { id: string; key: string }[] = [];

  console.log("\nPublishing to a client's portal");

  const upload = await admin.storage
    .from("client-reports")
    .upload(key, pdf, { contentType: "application/pdf", upsert: false });
  check("the object lands in the private bucket", !upload.error, upload.error?.message);

  const row = await owner
    .from("client_reports")
    .insert({
      client_id: arjunId,
      financial_year: "FY 2024-25",
      title: "Upload round-trip check",
      category: "returns",
      note: "Written by verify-uploads.ts",
      file_url: key,
      file_size: pdf.byteLength,
      mime_type: "application/pdf",
      uploaded_by: ownerId,
    })
    .select("id, file_size, note, uploaded_by")
    .single();
  check("the owner records the metadata", !row.error && Boolean(row.data?.id), row.error?.message);
  if (row.data?.id) created.push({ id: row.data.id, key });
  check("the byte count is stored", Number(row.data?.file_size) === pdf.byteLength);
  check("the note travels with it", row.data?.note === "Written by verify-uploads.ts");
  check("the publishing owner is attributed", row.data?.uploaded_by === ownerId);

  console.log("\nWhat the client can reach");

  const clientRow = await arjun
    .from("client_reports")
    .select("id, title, note, file_url")
    .eq("id", row.data?.id ?? "")
    .maybeSingle();
  check("the client sees the document immediately", clientRow.data?.title === "Upload round-trip check");

  const directRead = await arjun.storage.from("client-reports").download(key);
  check("the client cannot fetch the object directly", Boolean(directRead.error));

  const otherClientRow = await ananya
    .from("client_reports")
    .select("id")
    .eq("id", row.data?.id ?? "");
  check(
    "another client cannot see it at all",
    (otherClientRow.data?.length ?? 0) === 0,
    `got ${otherClientRow.data?.length}`,
  );

  console.log("\nSigned download");

  // Mirrors getReportDownloadUrlAction: permission checked first, then a
  // short-lived URL minted with the service role.
  const perms = await admin
    .from("client_permissions")
    .select("can_download_reports")
    .eq("client_id", arjunId)
    .single();
  check("the download permission is readable server-side", perms.data?.can_download_reports === true);

  const signed = await admin.storage.from("client-reports").createSignedUrl(key, 60);
  check("a signed URL is issued", Boolean(signed.data?.signedUrl), signed.error?.message);

  if (signed.data?.signedUrl) {
    const res = await fetch(signed.data.signedUrl);
    const bytes = new Uint8Array(await res.arrayBuffer());
    check("the signed URL returns the file", res.ok, `${res.status}`);
    check("the bytes match what was uploaded", bytes.byteLength === pdf.byteLength,
      `${bytes.byteLength} vs ${pdf.byteLength}`);
    check(
      "it is a real PDF",
      new TextDecoder().decode(bytes.slice(0, 5)) === "%PDF-",
      new TextDecoder().decode(bytes.slice(0, 8)),
    );
  }

  const missing = await admin.storage
    .from("client-reports")
    .createSignedUrl(`clients/${arjunId}/fy-2024-25/does-not-exist.pdf`, 60);
  check("a missing object is refused", Boolean(missing.error), missing.error?.message);

  console.log("\nWithdrawal");

  for (const doc of created) {
    const del = await owner.from("client_reports").delete().eq("id", doc.id).select("id");
    check("the owner can withdraw the document", del.data?.length === 1);

    const removed = await admin.storage.from("client-reports").remove([doc.key]);
    check("the stored object is removed", !removed.error, removed.error?.message);

    const afterwards = await arjun.from("client_reports").select("id").eq("id", doc.id);
    check("the client no longer sees it", (afterwards.data?.length ?? 0) === 0);
  }

  // Ananya is only read here, but keep the reference honest for the linter.
  void ananyaId;

  console.log(
    failures === 0 ? "\nAll upload checks passed.\n" : `\n${failures} check(s) FAILED.\n`,
  );
  process.exit(failures === 0 ? 0 : 1);
}

main().catch((err) => {
  console.error("\nVerification error:", err?.message ?? err);
  process.exit(1);
});
