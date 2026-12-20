import { ogImage, ogSize } from "@/lib/og";

export const alt = "Quoteasily electrical quoting software";
export const size = ogSize;
export const contentType = "image/png";

export default function Image() {
  return ogImage("Electrical quoting software", "Count devices, let materials follow, get it signed");
}
