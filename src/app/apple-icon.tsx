import { siteIcon } from "@/lib/seo/icon";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/** Home screen icon on iPhone and iPad (see siteIcon). */
export default function AppleIcon() {
  return siteIcon(size.width);
}
