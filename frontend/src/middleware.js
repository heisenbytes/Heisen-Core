// frontend/src/middleware.js
import { NextResponse } from "next/server";

/**
 * Page-route authentication is intentionally not enforced in middleware.
 *
 * The refresh cookie is scoped to Path=/api/v1/auth and is not sent on page
 * routes such as /, /login, or /signup. Using its presence as a page-route auth
 * signal produced false negatives and a / <-> /login redirect loop.
 *
 * AuthBootstrap restores the session after hydration; ProtectedGuard and
 * PublicGuard then apply route rules and show the splash while bootstrap runs.
 * Page requests intentionally pass through unchanged.
 */
export function middleware() {
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!api|_next/static|_next/image|favicon.ico|.*\\.svg|.*\\.png|.*\\.jpg).*)"
  ],
};
