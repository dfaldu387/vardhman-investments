import fs from "node:fs";
import path from "node:path";
import { type NextRequest, NextResponse } from "next/server";
import { getSession } from "@/lib/session";
import { queryOne } from "@/lib/db";
import { UPLOAD_DIR } from "@/lib/env";

export async function GET(
  _req: NextRequest,
  { params }: { params: Promise<{ id: string }> },
) {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const { id } = await params;

  const report = await queryOne<{
    id: string;
    client_id: string;
    title: string;
    file_url: string;
    financial_year: string;
    mime_type: string | null;
  }>(
    "SELECT id, client_id, title, file_url, financial_year, mime_type FROM client_reports WHERE id = $1",
    [id],
  );

  if (!report) return NextResponse.json({ error: "not found" }, { status: 404 });

  if (session.role !== "admin") {
    if (report.client_id !== session.userId) {
      return NextResponse.json({ error: "forbidden" }, { status: 403 });
    }

    const perms = await queryOne<{ can_download_reports: boolean }>(
      "SELECT can_download_reports FROM client_permissions WHERE client_id = $1",
      [session.userId],
    );

    if (!perms?.can_download_reports) {
      return NextResponse.json({ error: "downloads not enabled" }, { status: 403 });
    }
  }

  const absPath = path.join(UPLOAD_DIR(), report.file_url);

  if (!fs.existsSync(absPath)) {
    return NextResponse.json({ error: "file not found" }, { status: 404 });
  }

  const filename = `${report.financial_year.replace(/\s+/g, "-")}-${report.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")}`;

  const fileBuffer = fs.readFileSync(absPath);
  const contentType = report.mime_type ?? "application/octet-stream";

  return new NextResponse(fileBuffer, {
    headers: {
      "Content-Type": contentType,
      "Content-Disposition": `attachment; filename="${filename}"`,
      "Cache-Control": "no-store",
    },
  });
}
