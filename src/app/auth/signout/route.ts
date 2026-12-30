import { NextResponse, type NextRequest } from "next/server";
import { getSession } from "@/lib/session";

/**
 * Sign out.
 *
 * Note for anyone touching `src/middleware.ts`: this path must stay outside the
 * "bounce a signed-in visitor to their home" branch. Treating `/auth/*` as the
 * sign-in page meant the POST was redirected before it arrived, so the session
 * was never destroyed and Sign out silently did nothing.
 */
export async function POST(request: NextRequest) {
  const session = await getSession();
  session.destroy();

  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  // 303 so the browser follows with GET rather than re-POSTing.
  return NextResponse.redirect(url, { status: 303 });
}

/**
 * Destroying state on GET is deliberately *not* done here.
 *
 * A GET is issued by link prefetches, link previews and any third-party page
 * that can reference this URL, none of which represent intent to sign out. The
 * form in the account menu POSTs; this handler only sends a stray visitor
 * somewhere sensible.
 */
export async function GET(request: NextRequest) {
  const url = request.nextUrl.clone();
  url.pathname = "/";
  url.search = "";
  return NextResponse.redirect(url);
}
