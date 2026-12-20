import type { Metadata } from "next";
import Link from "next/link";
import { auth, signOut } from "@/auth";
import { connectDb } from "@/lib/db";
import { findInvite } from "@/server/services/team";
import { Organization } from "@/models/Organization";
import { User } from "@/models/User";
import { Button } from "@/components/ui/button";
import { LinkButton } from "@/components/ui/link-button";
import { AcceptInvite } from "./AcceptInvite";

export const metadata: Metadata = { title: "Join a team", robots: { index: false, follow: false } };

const ROLE = { admin: "an admin", estimator: "an estimator", viewer: "a viewer" } as Record<string, string>;

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  await connectDb();
  const inv = await findInvite(token);
  if (!inv) {
    return (
      <>
        <h1 className="text-xl font-medium">This invite link doesn&rsquo;t work</h1>
        <p className="mt-2 text-sm text-muted-foreground">It has expired, was already used or was cancelled. Ask the person who invited you to send a new one.</p>
        <LinkButton href="/login" variant="outline" className="mt-6 w-full">Go to log in</LinkButton>
      </>
    );
  }
  const [org, session] = await Promise.all([Organization.findById(inv.organizationId).select("name").lean(), auth()]);
  const me = session?.user?.id ? await User.findById(session.user.id).select("email").lean() : null;
  const back = `/invite/${token}`;

  return (
    <>
      <p className="text-sm text-muted-foreground">You&rsquo;re invited</p>
      <h1 className="mt-1 text-xl font-medium">Join {org?.name ?? "a team"}</h1>
      <p className="mt-2 text-sm text-muted-foreground">You&rsquo;ll join as {ROLE[inv.role] ?? inv.role}. This invite is for <span className="font-medium text-foreground">{inv.email}</span>.</p>
      {!me ? (
        <div className="mt-6 flex flex-col gap-2">
          <LinkButton href={`/signup?callbackUrl=${encodeURIComponent(back)}&email=${encodeURIComponent(inv.email)}`} className="w-full">Create account</LinkButton>
          <LinkButton href={`/login?callbackUrl=${encodeURIComponent(back)}`} variant="outline" className="w-full">I already have an account</LinkButton>
        </div>
      ) : me.email === inv.email ? (
        <AcceptInvite token={token} orgName={org?.name ?? "the team"} />
      ) : (
        <div className="mt-6 space-y-3">
          <p className="rounded-lg bg-warning/10 px-3 py-2 text-sm">You&rsquo;re logged in as {me.email}. Log in as {inv.email} to accept.</p>
          <form action={async () => { "use server"; await signOut({ redirectTo: `/login?callbackUrl=${encodeURIComponent(back)}` }); }}>
            <Button type="submit" variant="outline" className="w-full">Log out and switch account</Button>
          </form>
          <Link href="/dashboard" className="block text-center text-sm text-muted-foreground hover:text-foreground">Back to my account</Link>
        </div>
      )}
    </>
  );
}
