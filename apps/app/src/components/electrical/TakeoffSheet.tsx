"use client";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import type { TakeoffCatalogItem } from "@/lib/electrical/catalog";
import type { TakeoffQuoteSection } from "@/lib/electrical/toQuote";
import { TakeoffEstimator } from "./TakeoffEstimator";

/** The quote-builder version of the takeoff window: inserts the calculated phases into the quote. */
export function TakeoffSheet({
  open, onOpenChange, catalog, currency, locale, onApply,
}: {
  open: boolean; onOpenChange: (open: boolean) => void; catalog: TakeoffCatalogItem[]; currency: string; locale: string;
  onApply: (sections: TakeoffQuoteSection[]) => void;
}) {
  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="bottom" className="mx-auto w-full md:max-w-3xl">
        <SheetHeader className="border-b">
          <SheetTitle>Electrical takeoff</SheetTitle>
          <SheetDescription>Enter device counts, wiring method and wire size. Wire, conduit, boxes, plates, breakers, fittings and labor update instantly.</SheetDescription>
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-6">
          <TakeoffEstimator
            catalog={catalog} currency={currency} locale={locale} submitLabel="Add phases to quote"
            onSubmit={({ sections }) => { onApply(sections); onOpenChange(false); }}
          />
        </div>
      </SheetContent>
    </Sheet>
  );
}
