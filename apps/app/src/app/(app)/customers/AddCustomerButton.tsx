"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import dynamic from "next/dynamic";
// The form (react-hook-form + zod) only loads when the sheet opens, keeping it out of this page's first load.
const CustomerForm = dynamic(() => import("@/components/CustomerForm").then((m) => m.CustomerForm), { loading: () => <div className="h-72" aria-busy /> });

export function AddCustomerButton({ canEdit = true }: { canEdit?: boolean }) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  if (!canEdit) return null;
  return (
    <>
      <Button onClick={() => setOpen(true)}><Plus /> Add customer</Button>
      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-md">
          <SheetHeader><SheetTitle>New customer</SheetTitle></SheetHeader>
          <div className="px-4 pb-6">
            <CustomerForm onSaved={(c) => { setOpen(false); router.push(`/customers/${c.id}`); }} />
          </div>
        </SheetContent>
      </Sheet>
    </>
  );
}
