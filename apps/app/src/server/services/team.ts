import { createHash, randomBytes } from "node:crypto";
import { Invite } from "@/models/Invite";
import { Membership } from "@/models/Membership";
import { Organization } from "@/models/Organization";
import { User } from "@/models/User";
import { activityRepo } from "@/server/repositories/activity";
import { scoped, isId } from "@/server/repositories/base";
import { limits, PLAN_LIMITS } from "@/lib/limits";
import type { Role } from "@/lib/constants";
import type { TenantCtx } from "@/server/tenant";

export class TeamError extends Error {
  name = "TeamError";
}

const RANK: Record<Role, number> = { viewer: 0, estimator: 1, admin: 2, owner: 3 };
const INVITE_DAYS = 7;
export type InviteRole = "admin" | "estimator" | "viewer";
type Actor = TenantCtx & { userId: string; role: Role };

export const hashToken = (token: string) => createHash("sha256").update(token).digest("hex");

/** Who may hand out or change a role: owners anything below owner, admins only estimator/viewer. */
function assertCanAssign(actor: Actor, role: Role) {
  if (RANK[actor.role] < RANK.admin) throw new TeamError("Only owners and admins can manage the team.");
  if (role === "owner") throw new TeamError("There is one owner per business.");
  if (role === "admin" && actor.role !== "owner") throw new TeamError("Only the owner can make someone an admin.");
}

/** Creates an invite and returns the raw token (only ever shown in the emailed link). */
export async function createInvite(actor: Actor, email: string, role: InviteRole) {
  assertCanAssign(actor, role);
  email = email.trim().toLowerCase();
  const existingUser = await User.findOne({ email }).select("_id").lean();
  if (existingUser && (await Membership.exists({ userId: existingUser._id, organizationId: actor.orgId }))) throw new TeamError("That person is already on your team.");

  const org = await Organization.findById(actor.orgId).select("subscription").lean();
  const max = limits(org?.subscription as never).users;
  if (Number.isFinite(max)) {
    const used = (await Membership.countDocuments({ organizationId: actor.orgId })) + (await Invite.countDocuments(scoped(actor, { acceptedAt: null, revokedAt: null, expiresAt: { $gt: new Date() } })));
    if (used >= max) throw new TeamError(`Your plan allows ${max} ${max === 1 ? "person" : "people"}.${max < PLAN_LIMITS.team.users ? " Upgrade to Team in Settings, Billing to add more." : ""}`);
  }

  // one open invite per email: re-inviting replaces the old link
  await Invite.updateMany(scoped(actor, { email, acceptedAt: null, revokedAt: null }), { $set: { revokedAt: new Date() } });
  const token = randomBytes(24).toString("base64url");
  const invite = await Invite.create({ organizationId: actor.orgId, email, role, tokenHash: hashToken(token), invitedBy: actor.userId, expiresAt: new Date(Date.now() + INVITE_DAYS * 86_400_000) });
  await activityRepo.log(actor, { entity: "org", entityId: invite._id, action: "member_invited", meta: { email, role } });
  return { invite, token };
}

/** Looks up a usable invite by its raw token (for the join page). */
export async function findInvite(token: string) {
  if (typeof token !== "string" || token.length < 20 || token.length > 100) return null;
  const inv = await Invite.findOne({ tokenHash: hashToken(token) }).lean();
  if (!inv || inv.acceptedAt || inv.revokedAt || inv.expiresAt < new Date()) return null;
  return inv;
}

/** The signed-in user joins the org. The invite only works for the email it was sent to. */
export async function acceptInvite(userId: string, token: string) {
  const inv = await findInvite(token);
  if (!inv) throw new TeamError("This invite has expired or was already used. Ask for a new one.");
  const user = await User.findById(userId).select("email").lean();
  if (!user || user.email !== inv.email) throw new TeamError(`This invite is for ${inv.email}. Log in with that email to join.`);

  // claim the invite first so it can't be used twice
  const claimed = await Invite.updateOne({ _id: inv._id, acceptedAt: null, revokedAt: null }, { $set: { acceptedAt: new Date(), acceptedBy: userId } });
  if (!claimed.modifiedCount) throw new TeamError("This invite was already used.");
  if (!(await Membership.exists({ userId, organizationId: inv.organizationId }))) {
    await Membership.create({ userId, organizationId: inv.organizationId, role: inv.role });
  }
  await activityRepo.log({ orgId: String(inv.organizationId) }, { entity: "org", entityId: inv._id, action: "member_joined", meta: { email: inv.email, role: inv.role } });
  return String(inv.organizationId);
}

export async function revokeInvite(actor: Actor, inviteId: string) {
  if (RANK[actor.role] < RANK.admin) throw new TeamError("Only owners and admins can manage the team.");
  if (!isId(inviteId)) throw new TeamError("Invite not found.");
  await Invite.updateOne(scoped(actor, { _id: inviteId, acceptedAt: null }), { $set: { revokedAt: new Date() } });
}

async function memberOf(actor: Actor, memberId: string) {
  if (!isId(memberId)) throw new TeamError("Member not found.");
  const m = await Membership.findOne({ _id: memberId, organizationId: actor.orgId }).lean();
  if (!m) throw new TeamError("Member not found.");
  return m;
}

/** Changing someone needs a rank above theirs; nobody changes the owner or themselves. */
function assertCanManage(actor: Actor, target: { role: string; userId: unknown }) {
  if (String(target.userId) === actor.userId) throw new TeamError("You can't change your own role.");
  if (target.role === "owner") throw new TeamError("The owner can't be changed or removed.");
  if (RANK[actor.role] <= RANK[target.role as Role]) throw new TeamError("You can only manage people with a lower role than yours.");
}

export async function changeRole(actor: Actor, memberId: string, role: InviteRole) {
  const m = await memberOf(actor, memberId);
  assertCanManage(actor, m);
  assertCanAssign(actor, role);
  await Membership.updateOne({ _id: m._id, organizationId: actor.orgId }, { $set: { role } });
  await activityRepo.log(actor, { entity: "org", entityId: m._id, action: "member_role_changed", meta: { role } });
}

export async function removeMember(actor: Actor, memberId: string) {
  const m = await memberOf(actor, memberId);
  assertCanManage(actor, m);
  await Membership.deleteOne({ _id: m._id, organizationId: actor.orgId });
  await activityRepo.log(actor, { entity: "org", entityId: m._id, action: "member_removed" });
}

export async function listTeam(ctx: TenantCtx) {
  const [members, invites] = await Promise.all([
    Membership.find({ organizationId: ctx.orgId }).sort({ createdAt: 1 }).populate<{ userId: { _id: unknown; name?: string; email: string } }>("userId", "name email").lean(),
    Invite.find(scoped(ctx, { acceptedAt: null, revokedAt: null, expiresAt: { $gt: new Date() } })).sort({ createdAt: -1 }).lean(),
  ]);
  return { members, invites };
}
