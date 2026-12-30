import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/session";

/** POST-only so a stray link preview can never sign anyone out. */
export async function POST(request: NextRequest) {
  const session = await getSession();
  session.destroy();

  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  return NextResponse.redirect(url, { status: 303 });
}

export async function GET(request: NextRequest) {
  const session = await getSession();
  session.destroy();

  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  return NextResponse.redirect(url);
}
