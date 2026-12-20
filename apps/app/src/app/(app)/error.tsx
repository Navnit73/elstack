"use client";
import { startTransition } from "react";
import { useRouter } from "next/navigation";
import { TriangleAlert } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState, PageBody } from "@/components/layout/Page";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const router = useRouter();
  return (
    <PageBody>
      <EmptyState
        icon={<TriangleAlert className="size-8" />}
        title="This page didn't load"
        body={`Check your connection and try again.${error.digest ? ` Reference: ${error.digest}` : ""}`}
        action={<Button onClick={() => startTransition(() => { router.refresh(); reset(); })}>Try again</Button>}
      />
    </PageBody>
  );
}
