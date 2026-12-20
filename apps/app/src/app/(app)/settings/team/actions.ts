"use server";
import { revalidatePath } from "next/cache";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getTenant, getUserId, getMyOrgs, ORG_COOKIE } from "@/server/tenant";
import { run } from "@/server/action";
import { acceptInvite, changeRole, createInvite, removeMember, revokeInvite } from "@/server/services/team";
import { sendEmail } from "@/lib/email";
import { inviteEmail } from "@/lib/email/templates";
import { rateLimit } from "@/lib/rate-limit";
import { User } from "@/models/User";

const ROLE_LABEL = { admin: "an admin", estimator: "an estimator", viewer: "a viewer" } as const;
const inviteSchema = z.object({ email: z.email("Enter their email address"), role: z.enum(["admin", "estimator", "viewer"]) });

async function appUrl() {
  const h = await headers();
  return process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ?? `${h.get("x-forwarded-proto") ?? "http"}://${h.get("host")}`;
}
const setOrgCookie = async (orgId: string) =>
  (await cookies()).set(ORG_COOKIE, orgId, { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 365 });

export async function inviteAction(input: unknown) {
  return run(async () => {
    const t = await getTenant();
    await rateLimit(`invite:${t.userId}`, 20, 3600);
    const { email, role } = inviteSchema.parse(input);
    const { token } = await createInvite(t, email, role);
    const me = await User.findById(t.userId).select("name email").lean();
    await sendEmail({ to: email.trim().toLowerCase(), replyTo: me?.email, ...inviteEmail({ businessName: t.org.name, inviterName: me?.name || me?.email || "A teammate", role: ROLE_LABEL[role], url: `${await appUrl()}/invite/${token}` }) });
    revalidatePath("/settings/team");
  });
}

export async function revokeInviteAction(id: string) {
  return run(async () => {
    const t = await getTenant();
    await revokeInvite(t, id);
    revalidatePath("/settings/team");
  });
}

export async function changeRoleAction(memberId: string, role: unknown) {
  return run(async () => {
    const t = await getTenant();
    await changeRole(t, memberId, z.enum(["admin", "estimator", "viewer"]).parse(role));
    revalidatePath("/settings/team");
  });
}

export async function removeMemberAction(memberId: string) {
  return run(async () => {
    const t = await getTenant();
    await removeMember(t, memberId);
    revalidatePath("/settings/team");
  });
}

/** Org switcher. The cookie is only honored by getTenant() when the user has a membership there. */
export async function switchOrgAction(orgId: string) {
  const mine = await getMyOrgs();
  if (!mine.some((o) => o.id === orgId)) return { ok: false as const, error: "You're not a member of that business." };
  await setOrgCookie(orgId);
  redirect("/dashboard");
}

export async function acceptInviteAction(token: string) {
  const res = await run(async () => {
    const userId = await getUserId();
    return acceptInvite(userId, token);
  });
  if (!res.ok) return res;
  await setOrgCookie(res.data);
  redirect("/dashboard");
}
