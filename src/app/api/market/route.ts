import { NextResponse } from "next/server";
import { fetchIndexQuotes } from "@/lib/market";
import { getSession } from "@/lib/session";

export const dynamic = "force-dynamic";

export async function GET() {
  const session = await getSession();
  if (!session.userId) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const snapshot = await fetchIndexQuotes();
  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "no-store" },
  });
}
