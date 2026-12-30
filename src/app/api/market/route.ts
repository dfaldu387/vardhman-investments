import { NextResponse } from "next/server";
import { fetchIndexQuotes } from "@/lib/market";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

/** Index quotes for the top ticker. Signed-in users only. */
export async function GET() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }

  const snapshot = await fetchIndexQuotes();
  return NextResponse.json(snapshot, {
    headers: { "Cache-Control": "no-store" },
  });
}
