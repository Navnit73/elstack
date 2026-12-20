"use client";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { acceptInviteAction } from "@/app/(app)/settings/team/actions";

export function AcceptInvite({ token, orgName }: { token: string; orgName: string }) {
  const [pending, start] = useTransition();
  return (
    <Button className="mt-6 w-full" pending={pending}
      onClick={() => start(async () => { const r = await acceptInviteAction(token); if (r && !r.ok) toast.error(r.error); })}>
      Join {orgName}
    </Button>
  );
}
