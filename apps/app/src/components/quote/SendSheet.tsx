"use client";
import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { Link2, Mail, MessageCircle, MessageSquare } from "lucide-react";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Button } from "@/components/ui/button";
import { markSharedAction, sendQuoteAction } from "@/app/(app)/quotes/actions";

type Props = { open: boolean; onOpenChange: (o: boolean) => void; quoteId: string; publicUrl: string; email?: string | null; phone?: string | null; orgName: string; title: string; expired: boolean; flush: () => Promise<boolean>; onSent: () => void };

export function SendSheet({ open, onOpenChange, quoteId, publicUrl, email, phone, orgName, title, expired, flush, onSent }: Props) {
  const [to, setTo] = useState(email ?? "");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  // The customer can be picked after the builder mounts; refresh the address each time the sheet opens.
  useEffect(() => { if (open) setTo((cur) => cur || email || ""); }, [open, email]);
  const shareText = `${orgName} sent you a quote for ${title}: ${publicUrl}`;

  const sendEmail = () => start(async () => {
    if (!(await flush())) return void toast.error("Couldn't save your latest changes. Check your connection and try again.");
    const res = await sendQuoteAction(quoteId, { to, message: message || undefined });
    if (!res.ok) return void toast.error(res.error);
    toast.success(res.data.dev ? "Sent (dev mode: email saved to .dev-mail/)" : `Quote sent to ${to}`);
    onSent();
    onOpenChange(false);
  });

  const share = (channel: "sms" | "whatsapp" | "link") => {
    if (expired) return void toast.error("This quote has passed its valid-until date. Pick a new date before sending.");
    // Open the share target synchronously inside the tap: iOS Safari blocks popups/share/clipboard after an await.
    if (channel === "link") {
      if (navigator.share) navigator.share({ title, text: shareText, url: publicUrl }).catch((e: Error) => { if (e.name !== "AbortError") toast.error("Couldn't open the share menu"); });
      else navigator.clipboard.writeText(publicUrl).then(() => toast.success("Link copied"), () => toast.error("Couldn't copy. Copy the link below instead."));
    } else {
      const href = channel === "sms" ? `sms:${phone ?? ""}?&body=${encodeURIComponent(shareText)}` : `https://wa.me/${(phone ?? "").replace(/\D/g, "")}?text=${encodeURIComponent(shareText)}`;
      window.open(href, "_blank", "noopener");
    }
    // The link is token-based, so saving right after still shows the customer the latest version.
    start(async () => {
      if (!(await flush())) return void toast.error("Couldn't save your latest changes. Re-share once you're back online.");
      const res = await markSharedAction(quoteId, channel);
      if (!res.ok) return void toast.error(res.error);
      onSent();
    });
  };

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto max-h-[90dvh] max-w-2xl overflow-y-auto rounded-t-xl">
        <SheetHeader><SheetTitle>Send quote</SheetTitle></SheetHeader>
        <div className="space-y-4 px-4 pb-6">
          <div className="space-y-1.5"><Label htmlFor="send-to">Customer email</Label><Input id="send-to" type="email" inputMode="email" value={to} onChange={(e) => setTo(e.target.value)} placeholder="customer@example.com" /></div>
          <div className="space-y-1.5"><Label htmlFor="send-msg">Message (optional)</Label><Textarea id="send-msg" rows={3} value={message} onChange={(e) => setMessage(e.target.value)} placeholder={`Thanks for having us out. Here's your quote for ${title}.`} /></div>
          <Button variant="accent" size="lg" className="w-full" pending={pending} disabled={!to} onClick={sendEmail}><Mail /> Send by email</Button>
          <div className="grid grid-cols-3 gap-2">
            <Button variant="outline" disabled={pending} onClick={() => share("sms")}><MessageSquare /> SMS</Button>
            <Button variant="outline" disabled={pending} onClick={() => share("whatsapp")}><MessageCircle /> WhatsApp</Button>
            <Button variant="outline" disabled={pending} onClick={() => share("link")}><Link2 /> Link</Button>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="public-link">Customer link</Label>
            <Input id="public-link" readOnly value={publicUrl} onFocus={(e) => e.currentTarget.select()} className="text-sm text-muted-foreground" />
          </div>
          <p className="text-xs text-muted-foreground">Your customer opens the quote in their browser, with no login, and can approve it or download a PDF.</p>
        </div>
      </SheetContent>
    </Sheet>
  );
}
