// The wordmark is navy on transparent, so on a dark surface it sits on a white chip.
export function Logo({ className = "", onDark = false }: { className?: string; onDark?: boolean }) {
  return (
    <span className={`inline-flex items-center ${onDark ? "rounded-lg bg-white px-2.5 py-1.5" : ""} ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/assets/logo.webp" alt="ElStacks" width={130} height={30} />
    </span>
  );
}
