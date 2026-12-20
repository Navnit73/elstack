import type { Metadata } from "next";
import { getTenant } from "@/server/tenant";
import { listTeam } from "@/server/services/team";
import { PageBody, PageHeader } from "@/components/layout/Page";
import { SettingsNav } from "../nav";
import { TeamPanel } from "./TeamPanel";

export const metadata: Metadata = { title: "Team" };

export default async function TeamPage() {
  const t = await getTenant();
  const { members, invites } = await listTeam(t);
  const fmt = (d: Date) => d.toLocaleDateString(t.org.locale ?? "en-US", { dateStyle: "medium" });
  return (
    <>
      <PageHeader title="Settings" />
      <PageBody>
        <SettingsNav current="team" />
        <TeamPanel
          me={{ userId: t.userId, role: t.role }}
          members={members.map((m) => ({ id: String(m._id), userId: String(m.userId?._id), name: m.userId?.name || m.userId?.email || "Former user", email: m.userId?.email ?? "", role: m.role, joined: fmt(m.createdAt) }))}
          invites={invites.map((i) => ({ id: String(i._id), email: i.email, role: i.role, expires: fmt(i.expiresAt) }))}
        />
      </PageBody>
    </>
  );
}
