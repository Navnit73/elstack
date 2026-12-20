import { auth } from "@/auth";
import { signOutAction } from "../(auth)/actions";
import { SessionGuard } from "@/components/SessionGuard";
import { getMyOrgs, getTenant } from "@/server/tenant";
import { AppShell } from "@/components/layout/AppShell";
import { effectivePlan } from "@/lib/limits";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const [t, session, orgs] = await Promise.all([getTenant(), auth(), getMyOrgs()]);
  const email = session?.user?.email ?? "";
  const user = { name: session?.user?.name || email.split("@")[0] || "Account", email, role: t.role, orgId: t.orgId, orgs,
    // only owners and admins can change the plan, so only they see the header Upgrade button
    canUpgrade: effectivePlan(t.org.subscription) === "free" && (t.role === "owner" || t.role === "admin") };
  return <AppShell orgName={t.org.name} user={user} signOutAction={signOutAction}><SessionGuard />{children}</AppShell>;
}
