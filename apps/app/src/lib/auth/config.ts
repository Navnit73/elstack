// Edge-safe Auth.js config (used by middleware). No database access here.
import type { NextAuthConfig } from "next-auth";
import { safeNext } from "./redirect";

/** Sessions last 24 hours from sign-in (fixed, not sliding). The cookie is persistent, so closing the browser keeps the user signed in until then. */
export const SESSION_MAX_AGE = 24 * 60 * 60;

const PUBLIC = [/^\/session-ended$/, /^\/api\/health$/, /^\/login/, /^\/signup/, /^\/q\//, /^\/i\//, /^\/invite\//, /^\/api\/auth/, /^\/api\/webhooks/, /^\/api\/public/, /^\/api\/payments\/webhook$/];
const cookieDomain = process.env.AUTH_COOKIE_DOMAIN; // ".elstacks.com" in production

export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: SESSION_MAX_AGE },
  jwt: { maxAge: SESSION_MAX_AGE },
  trustHost: true,
  providers: [],
  ...(cookieDomain && {
    cookies: {
      sessionToken: {
        name: "__Secure-authjs.session-token",
        options: { domain: cookieDomain, httpOnly: true, sameSite: "lax", path: "/", secure: true },
      },
    },
  }),
  callbacks: {
    authorized({ auth, request }) {
      const { pathname } = request.nextUrl;
      const signedIn = !!auth?.user;
      // A signed-in user has no business on the login or signup page.
      if (signedIn && /^\/(login|signup)\/?$/.test(pathname)) {
        return Response.redirect(new URL(safeNext(request.nextUrl.searchParams.get("callbackUrl")) ?? "/dashboard", request.nextUrl));
      }
      if (PUBLIC.some((r) => r.test(pathname))) return true;
      if (signedIn) return true;
      // API callers (and the app's own fetches) need a status code, not a redirect to an HTML page.
      if (pathname.startsWith("/api/")) return Response.json({ error: "Unauthorized" }, { status: 401 });
      return false;
    },
    session({ session, token }) {
      if (token.uid && session.user) session.user.id = token.uid as string;
      return session;
    },
  },
} satisfies NextAuthConfig;
