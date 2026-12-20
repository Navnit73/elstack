import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { auth } from "@/auth";
import { connectDb } from "@/lib/db";
import { User } from "@/models/User";
import { Membership } from "@/models/Membership";
import { Organization, type OrganizationDoc } from "@/models/Organization";
import type { Role } from "@/lib/constants";
import { effectivePlan } from "@/lib/limits";

export type TenantCtx = { orgId: string; userId?: string };
export type Tenant = TenantCtx & { userId: string; role: Role; org: OrganizationDoc & { _id: unknown } };

const RANK: Record<Role, number> = { viewer: 0, estimator: 1, admin: 2, owner: 3 };

export class ForbiddenError extends Error {
  name = "ForbiddenError";
  constructor() { super("You don't have permission to do that."); }
}

export const getUserId = cache(async (): Promise<string> => {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");
  // A still-valid token must not outlive its account.
  await connectDb();
  if (!(await User.exists({ _id: session.user.id }))) redirect("/session-ended");
  return session.user.id;
});

/** Cookie set by the org switcher. Only a hint: it is honored only if the user has a membership in that org. */
export const ORG_COOKIE = "qe_org";

/** The signed-in user's organization. The org id always comes from the membership, never the client. */
// One membership query and one org query per request, shared by getTenant and getMyOrgs (the app layout calls both).
const myMemberships = cache(async () => {
  const userId = await getUserId();
  await connectDb();
  const memberships = await Membership.find({ userId }).sort({ createdAt: 1 }).lean();
  const orgs = memberships.length ? await Organization.find({ _id: { $in: memberships.map((m) => m.organizationId) } }).lean() : [];
  return { userId, memberships, orgs: new Map(orgs.map((o) => [String(o._id), o])) };
});

/** Tenant without the paywall check: only the /subscribe page and its checkout actions use it. */
export const getTenantUnpaid = cache(async (): Promise<Tenant> => {
  const { userId, memberships: all, orgs } = await myMemberships();
  const wanted = (await cookies()).get(ORG_COOKIE)?.value;
  const m = all.find((x) => wanted && String(x.organizationId) === wanted) ?? all[0];
  if (!m) redirect("/onboarding");
  const org = orgs.get(String(m.organizationId));
  if (!org) redirect("/onboarding");
  return { userId, orgId: String(m.organizationId), role: m.role as Role, org: org as Tenant["org"] };
});

/** Hard paywall: no active paid plan means no access. Every page, action and API route goes through here. */
export const getTenant = cache(async (): Promise<Tenant> => {
  const t = await getTenantUnpaid();
  if (effectivePlan(t.org.subscription) === "free") redirect("/subscribe");
  return t;
});

export function requireRole(t: Pick<Tenant, "role">, min: Role) {
  if (RANK[t.role] < RANK[min]) throw new ForbiddenError();
}

/** Every business the user belongs to, for the switcher. */
export const getMyOrgs = cache(async () => {
  const { memberships, orgs } = await myMemberships();
  return memberships.flatMap((m) => {
    const o = orgs.get(String(m.organizationId));
    return o ? [{ id: String(o._id), name: o.name, role: m.role as Role }] : [];
  });
});
