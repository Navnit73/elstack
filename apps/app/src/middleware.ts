import NextAuth from "next-auth";
import { authConfig } from "@/lib/auth/config";

export default NextAuth(authConfig).auth;

export const config = {
  // Skip static files and Next internals; public routes are allowed in authConfig.authorized.
  matcher: ["/((?!_next/static|_next/image|favicon.ico|icon.png|apple-icon.png|assets/|manifest.webmanifest|uploads/).*)"],
};
