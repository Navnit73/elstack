import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { startDb, stopDb, onTeamPlan } from "./setup-db";
import { User } from "@/models/User";
import { Invite } from "@/models/Invite";
import { Membership } from "@/models/Membership";
import { createOrganization } from "@/server/services/onboarding";
import { createInvite, acceptInvite, revokeInvite, changeRole, removeMember, listTeam, findInvite, TeamError } from "@/server/services/team";

type Actor = { orgId: string; userId: string; role: "owner" | "admin" | "estimator" | "viewer" };
let owner: Actor, other: Actor;

beforeAll(async () => {
  await startDb();
  const [u, v] = await User.create([{ email: "boss@example.com" }, { email: "elsewhere@example.com" }]);
  const org = await createOrganization(String(u._id), { businessName: "Team Co", trades: ["general"], currency: "USD", taxRateBps: 0 });
  const orgB = await createOrganization(String(v._id), { businessName: "Other Co", trades: ["general"], currency: "USD", taxRateBps: 0 });
  await onTeamPlan(org._id);
  await onTeamPlan(orgB._id);
  owner = { orgId: String(org._id), userId: String(u._id), role: "owner" };
  other = { orgId: String(orgB._id), userId: String(v._id), role: "owner" };
});
afterAll(stopDb);

async function join(email: string, role: "admin" | "estimator" | "viewer"): Promise<Actor> {
  const { token } = await createInvite(owner, email, role);
  const u = (await User.findOne({ email })) ?? (await User.create({ email }));
  await acceptInvite(String(u._id), token);
  return { orgId: owner.orgId, userId: String(u._id), role };
}
const membershipOf = (a: Actor) => Membership.findOne({ userId: a.userId, organizationId: a.orgId }).lean();

describe("team invites", () => {
  it("joins the org with the invited role, once, and only for the invited email", async () => {
    const { token } = await createInvite(owner, "Sam@Example.com ", "estimator");
    expect((await Invite.findOne({ email: "sam@example.com" }).lean())!.tokenHash).not.toBe(token); // only the hash is stored

    const intruder = await User.create({ email: "intruder@example.com" });
    await expect(acceptInvite(String(intruder._id), token)).rejects.toThrow(/This invite is for sam@example.com/);

    const sam = await User.create({ email: "sam@example.com" });
    expect(await acceptInvite(String(sam._id), token)).toBe(owner.orgId);
    expect((await Membership.findOne({ userId: sam._id, organizationId: owner.orgId }).lean())!.role).toBe("estimator");
    await expect(acceptInvite(String(sam._id), token)).rejects.toBeInstanceOf(TeamError); // single use
    await expect(createInvite(owner, "sam@example.com", "viewer")).rejects.toThrow(/already on your team/);
  });

  it("rejects expired and revoked invites, and re-inviting replaces the old link", async () => {
    const first = await createInvite(owner, "late@example.com", "viewer");
    const second = await createInvite(owner, "late@example.com", "viewer");
    expect(await findInvite(first.token)).toBeNull();
    expect(await findInvite(second.token)).not.toBeNull();
    await Invite.updateOne({ _id: second.invite._id }, { $set: { expiresAt: new Date(Date.now() - 1000) } });
    expect(await findInvite(second.token)).toBeNull();

    const third = await createInvite(owner, "late@example.com", "viewer");
    await revokeInvite(owner, String(third.invite._id));
    expect(await findInvite(third.token)).toBeNull();
  });

  it("enforces who can grant and change roles", async () => {
    const admin = await join("admin@example.com", "admin");
    const est = await join("est@example.com", "estimator");
    const ownerMembership = (await membershipOf(owner))!;
    const estMembership = (await membershipOf(est))!;
    const adminMembership = (await membershipOf(admin))!;

    await expect(createInvite(admin, "x@example.com", "admin")).rejects.toThrow(/Only the owner can make someone an admin/);
    await expect(createInvite(est, "x@example.com", "viewer")).rejects.toThrow(/Only owners and admins/);
    await expect(changeRole(admin, String(ownerMembership._id), "viewer")).rejects.toThrow(/owner can't be changed/);
    await expect(changeRole(admin, String(adminMembership._id), "viewer")).rejects.toThrow(/your own role/);
    await expect(changeRole(admin, String(estMembership._id), "admin")).rejects.toThrow(/Only the owner/);

    await changeRole(admin, String(estMembership._id), "viewer");
    expect((await membershipOf(est))!.role).toBe("viewer");
    await removeMember(owner, String(adminMembership._id));
    expect(await membershipOf(admin)).toBeNull();
  });

  it("keeps team data inside its own org", async () => {
    const { invite } = await createInvite(owner, "private@example.com", "viewer");
    const ownerMembership = (await membershipOf(owner))!;
    const theirs = await listTeam(other);
    expect(theirs.members.map((m) => m.userId.email)).toEqual(["elsewhere@example.com"]);
    expect(theirs.invites).toHaveLength(0);
    await revokeInvite(other, String(invite._id)); // no effect across orgs
    expect((await Invite.findById(invite._id).lean())!.revokedAt).toBeUndefined();
    await expect(changeRole(other, String(ownerMembership._id), "viewer")).rejects.toThrow(/not found/);
    await expect(removeMember(other, String(ownerMembership._id))).rejects.toThrow(/not found/);
  });
});
