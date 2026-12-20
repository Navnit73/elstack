import { ogImage, ogSize } from "@/lib/og";

export const alt = "ElStacks pricing";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage("Pricing", "Simple pricing for electrical quoting software, 3-day free trial");
}
