// Edge-safe Auth.js config (used by middleware). No database access here.
import type { NextAuthConfig } from "next-auth";

const PUBLIC = [/^\/api\/health$/, /^\/login/, /^\/signup/, /^\/q\//, /^\/i\//, /^\/invite\//, /^\/api\/auth/, /^\/api\/webhooks/, /^\/api\/public/, /^\/api\/payments\/webhook$/];
const cookieDomain = process.env.AUTH_COOKIE_DOMAIN; // ".quoteasily.com" in production

export const authConfig = {
  pages: { signIn: "/login" },
  session: { strategy: "jwt", maxAge: 30 * 24 * 60 * 60 },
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
      if (PUBLIC.some((r) => r.test(pathname))) return true;
      return !!auth?.user;
    },
    session({ session, token }) {
      if (token.uid && session.user) session.user.id = token.uid as string;
      return session;
    },
  },
} satisfies NextAuthConfig;
