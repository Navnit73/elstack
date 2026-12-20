import { EmptyState } from "@/components/layout/Page";
import { LinkButton } from "@/components/ui/link-button";

/** Shown in place of a page the business's plan doesn't include. */
export function UpgradeState({ title, body }: { title: string; body: string }) {
  return <EmptyState title={title} body={body} action={<LinkButton href="/settings/billing">See plans</LinkButton>} />;
}
