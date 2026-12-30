import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/session";

function rootUrl(request: NextRequest): string {
  const proto = request.headers.get("x-forwarded-proto") ?? "http";
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host") ?? "localhost";
  return `${proto}://${host}/`;
}

export async function POST(request: NextRequest) {
  const session = await getSession();
  session.destroy();
  return NextResponse.redirect(rootUrl(request), { status: 303 });
}

export async function GET(request: NextRequest) {
  return NextResponse.redirect(rootUrl(request));
}
