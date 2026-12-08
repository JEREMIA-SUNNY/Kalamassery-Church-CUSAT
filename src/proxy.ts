import { NextResponse, type NextRequest } from "next/server";
import { MEMBER_COOKIE, verifyToken } from "@/lib/token";

// First line of the group-code gate. It checks the cookie signature and expiry;
// server code additionally checks the token against the current code (rotation).
// Every server action and route handler re-checks on its own.
const PUBLIC_PATHS = new Set(["/gate", "/gate/enter", "/robots.txt", "/sw.js", "/manifest.webmanifest", "/favicon.ico"]);

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (PUBLIC_PATHS.has(pathname) || pathname.startsWith("/api/cron/")) return NextResponse.next();

  const ok = verifyToken(request.cookies.get(MEMBER_COOKIE)?.value, process.env.SESSION_SECRET ?? "");
  if (ok?.r === "member") return NextResponse.next();

  if (pathname.startsWith("/api/")) {
    return NextResponse.json({ error: "unauthorised" }, { status: 401 });
  }
  return NextResponse.redirect(new URL("/gate", request.url));
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|icons/|images/|fonts/).*)"],
};
