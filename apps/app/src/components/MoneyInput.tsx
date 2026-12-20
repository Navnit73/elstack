"use client";
import { useEffect, useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { fromMinor, toMinor } from "@/lib/money";

/** Edits a minor-unit amount as a decimal string; commits on blur or Enter. */
export function MoneyInput({ value, onChange, prefix = "$", ...props }: { value: number; onChange: (minor: number) => void; prefix?: string } & Omit<React.ComponentProps<"input">, "value" | "onChange">) {
  const [text, setText] = useState(fromMinor(value).toFixed(2));
  const focused = useRef(false);
  // Sync from props only when not being edited, so a re-render never overwrites typing.
  useEffect(() => { if (!focused.current) setText(fromMinor(value).toFixed(2)); }, [value]);
  const commit = () => {
    focused.current = false;
    const m = toMinor(text);
    if (m === null) setText(fromMinor(value).toFixed(2));
    else if (m !== value) onChange(m);
  };
  return (
    <div className="relative">
      <span className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm text-muted-foreground">{prefix}</span>
      <Input inputMode="decimal" value={text} onChange={(e) => setText(e.target.value)} onBlur={commit} onKeyDown={(e) => e.key === "Enter" && (e.currentTarget.blur())} onFocus={(e) => { focused.current = true; e.currentTarget.select(); }} className="tabular pl-7 text-right" {...props} />
    </div>
  );
}

export const currencySymbol = (currency: string, locale = "en-US") =>
  new Intl.NumberFormat(locale, { style: "currency", currency }).formatToParts(0).find((p) => p.type === "currency")?.value ?? "$";
