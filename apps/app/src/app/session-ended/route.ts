import { signOut } from "@/auth";

/** Landing point for a valid token whose account no longer exists: clears the cookie, then shows the login page (no redirect loop). */
export async function GET() {
  await signOut({ redirectTo: "/login" });
}
