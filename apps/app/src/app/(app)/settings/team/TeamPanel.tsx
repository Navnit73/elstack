"use client";
import { useState, useTransition } from "react";
import { toast } from "sonner";
import { Mail, UserMinus, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { Role } from "@/lib/constants";
import { changeRoleAction, inviteAction, removeMemberAction, revokeInviteAction } from "./actions";

const RANK: Record<Role, number> = { viewer: 0, estimator: 1, admin: 2, owner: 3 };
const ROLE: Record<Role, { label: string; help: string }> = {
  owner: { label: "Owner", help: "Everything, including the team and business settings" },
  admin: { label: "Admin", help: "Everything except changing admins or the owner" },
  estimator: { label: "Estimator", help: "Builds, sends and invoices quotes" },
  viewer: { label: "Viewer", help: "Can look, can't change anything" },
};

type Member = { id: string; userId: string; name: string; email: string; role: string; joined: string };
type PendingInvite = { id: string; email: string; role: string; expires: string };

export function TeamPanel({ me, members, invites }: { me: { userId: string; role: Role }; members: Member[]; invites: PendingInvite[] }) {
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"admin" | "estimator" | "viewer">("estimator");
  const [busy, start] = useTransition();
  const [act, setAct] = useState("");
  const manager = RANK[me.role] >= RANK.admin;
  // roles this person may hand out: owners up to admin, admins up to estimator
  const grantable = (["admin", "estimator", "viewer"] as const).filter((r) => me.role === "owner" || r !== "admin");
  const canManage = (m: Member) => manager && m.userId !== me.userId && m.role !== "owner" && RANK[me.role] > RANK[m.role as Role];

  const go = (key: string, fn: () => Promise<{ ok: boolean; error?: string }>, ok: string, after?: () => void) => {
    setAct(key);
    start(async () => {
      const r = await fn();
      if (!r.ok) return void toast.error(r.error);
      toast.success(ok);
      after?.();
    });
  };

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[3fr_2fr]">
      <div className="flex flex-col gap-4">
        <section className="rounded-xl border bg-card">
          <h2 className="border-b px-4 py-3 font-medium">People <span className="tabular font-normal text-muted-foreground">{members.length}</span></h2>
          <ul className="divide-y">
            {members.map((m) => (
              <li key={m.id} className="flex flex-wrap items-center gap-3 px-4 py-3">
                <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary-soft text-xs font-medium text-primary" aria-hidden>
                  {m.name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-medium">{m.name}{m.userId === me.userId && <span className="font-normal text-muted-foreground"> (you)</span>}</p>
                  <p className="truncate text-sm text-muted-foreground">{m.email} · joined {m.joined}</p>
                </div>
                {canManage(m) ? (
                  <div className="flex items-center gap-1">
                    <select aria-label={`Role for ${m.name}`} value={m.role} disabled={busy}
                      onChange={(e) => go(`role-${m.id}`, () => changeRoleAction(m.id, e.target.value), "Role updated")}
                      className="h-10 rounded-lg border bg-card px-2 text-sm">
                      {grantable.map((r) => <option key={r} value={r}>{ROLE[r].label}</option>)}
                    </select>
                    <Button variant="ghost" size="icon" aria-label={`Remove ${m.name}`} pending={busy && act === `rm-${m.id}`} disabled={busy}
                      onClick={() => confirm(`Remove ${m.name} from the team? They lose access right away.`) && go(`rm-${m.id}`, () => removeMemberAction(m.id), "Removed from the team")}><UserMinus /></Button>
                  </div>
                ) : (
                  <span className="text-sm text-muted-foreground">{ROLE[m.role as Role]?.label ?? m.role}</span>
                )}
              </li>
            ))}
          </ul>
        </section>

        {invites.length > 0 && (
          <section className="rounded-xl border bg-card">
            <h2 className="border-b px-4 py-3 font-medium">Pending invites</h2>
            <ul className="divide-y">
              {invites.map((i) => (
                <li key={i.id} className="flex items-center gap-3 px-4 py-3 text-sm">
                  <Mail className="size-4 shrink-0 text-muted-foreground" />
                  <div className="min-w-0 flex-1"><p className="truncate font-medium">{i.email}</p><p className="text-muted-foreground">{ROLE[i.role as Role]?.label} · link expires {i.expires}</p></div>
                  {manager && (
                    <Button variant="ghost" size="icon" aria-label={`Cancel invite for ${i.email}`} pending={busy && act === `rv-${i.id}`} disabled={busy}
                      onClick={() => go(`rv-${i.id}`, () => revokeInviteAction(i.id), "Invite cancelled")}><X /></Button>
                  )}
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>

      {manager ? (
        <section className="rounded-xl border bg-card p-4">
          <h2 className="font-medium">Invite someone</h2>
          <p className="mt-0.5 text-sm text-muted-foreground">They get an email with a link to join. It works for 7 days.</p>
          <form className="mt-3 space-y-3" onSubmit={(e) => { e.preventDefault(); go("invite", () => inviteAction({ email, role }), `Invite sent to ${email}`, () => setEmail("")); }}>
            <div className="space-y-1.5"><Label htmlFor="inv-email">Email</Label><Input id="inv-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@example.com" required /></div>
            <fieldset className="space-y-2">
              <legend className="mb-1.5 text-sm font-medium">Role</legend>
              {grantable.map((r) => (
                <label key={r} className="flex cursor-pointer items-start gap-3 rounded-lg border p-3 has-[:checked]:border-primary has-[:checked]:bg-primary-soft">
                  <input type="radio" name="role" value={r} checked={role === r} onChange={() => setRole(r)} className="mt-1 accent-[var(--primary)]" />
                  <span><span className="block text-sm font-medium">{ROLE[r].label}</span><span className="block text-sm text-muted-foreground">{ROLE[r].help}</span></span>
                </label>
              ))}
            </fieldset>
            <Button type="submit" className="w-full" pending={busy && act === "invite"} disabled={busy || !email}><Mail /> Send invite</Button>
          </form>
        </section>
      ) : (
        <p className="rounded-xl border bg-card p-4 text-sm text-muted-foreground">Only owners and admins can invite people or change roles.</p>
      )}
    </div>
  );
}
