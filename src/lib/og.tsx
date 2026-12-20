import { ImageResponse } from "next/og";
import { readFileSync } from "node:fs";
import { join } from "node:path";

// next/og can't fetch site-relative paths, so the mark goes in as a data URL
const markDataUrl = () => `data:image/png;base64,${readFileSync(join(process.cwd(), "public/logo.png")).toString("base64")}`;

export const ogSize = { width: 1200, height: 630 };

// Shared 1200x630 social card: brand mark, eyebrow, headline
export function ogImage(eyebrow: string, headline: string) {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", justifyContent: "space-between", background: "#10243d", padding: 72, fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={markDataUrl()} width={60} height={60} alt="" />
          <span style={{ fontSize: 36, fontWeight: 600, color: "#ffffff" }}>Quoteasily</span>
        </div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <span style={{ fontSize: 30, color: "#ffb900" }}>{eyebrow}</span>
          <span style={{ marginTop: 20, fontSize: 68, lineHeight: 1.08, color: "#ffffff", letterSpacing: -2 }}>{headline}</span>
        </div>
        <div style={{ display: "flex", height: 8, width: 160, background: "#ffb900", borderRadius: 4 }} />
      </div>
    ),
    ogSize,
  );
}
