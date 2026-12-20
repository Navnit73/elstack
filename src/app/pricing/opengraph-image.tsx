import { ogImage, ogSize } from "@/lib/og";

export const alt = "Quoteasily pricing";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage("Pricing", "Simple pricing for electrical quoting software, start free");
}
