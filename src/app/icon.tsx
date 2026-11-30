import { siteIcon } from "@/lib/seo/icon";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/** Browser tab icon (see siteIcon). */
export default function Icon() {
  return siteIcon(size.width);
}
