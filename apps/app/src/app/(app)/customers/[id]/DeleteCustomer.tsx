"use client";
import { useTransition } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { deleteCustomerAction } from "../actions";

export function DeleteCustomer({ id }: { id: string }) {
  const [pending, start] = useTransition();
  return (
    <Button variant="destructive" pending={pending} onClick={() => {
      if (!confirm("Delete this customer? This can't be undone.")) return;
      start(async () => { const r = await deleteCustomerAction(id); if (r && !r.ok) toast.error(r.error); });
    }}>Delete customer</Button>
  );
}
