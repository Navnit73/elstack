import Link from "next/link";

// The footer shows the wordmark with its tagline; the header uses the compact one.
export function Logo({ full = false }: { full?: boolean }) {
  return (
    <Link href="/" aria-label="ElStacks home" className="flex shrink-0 items-center">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={full ? "/brand/logo-full.webp" : "/brand/logo.webp"} alt="ElStacks" width={full ? 225 : 156} height={full ? 52 : 36} />
    </Link>
  );
}
