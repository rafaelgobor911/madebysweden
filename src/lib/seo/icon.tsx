import { cacheLife } from "next/cache";
import { ImageResponse } from "next/og";

/**
 * Albert Sans ExtraBold for the letters, downloaded once (cached, like next/font)
 * and limited to the three letters. Falls back to the default font offline.
 */
async function albertSans(text: string): Promise<ArrayBuffer | null> {
  "use cache";
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=Albert+Sans:wght@800&text=${encodeURIComponent(text)}`,
      { signal: AbortSignal.timeout(5000) },
    ).then((r) => r.text());
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) throw new Error("font URL not found");
    const font = await fetch(url, { signal: AbortSignal.timeout(5000) }).then((r) =>
      r.arrayBuffer(),
    );
    cacheLife("max");
    return font;
  } catch {
    // offline (or Google Fonts down): default font, tried again in a few minutes
    cacheLife("minutes");
    return null;
  }
}

/**
 * The site icon: "MBS" in yellow on blue, the colors of the Swedish flag (Rafa's
 * suggestion, 30/11/2026; DESIGN.md). Text only, no Volvo brand elements (rule 1).
 */
export async function siteIcon(size: number) {
  const font = await albertSans("MBS");
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#006aa7",
        color: "#fecc02",
        fontFamily: font ? "Albert Sans" : undefined,
        fontSize: Math.round(size * 0.4),
        fontWeight: 800,
        letterSpacing: "-0.04em",
      }}
    >
      MBS
    </div>,
    {
      width: size,
      height: size,
      fonts: font ? [{ name: "Albert Sans", data: font, weight: 800, style: "normal" }] : undefined,
    },
  );
}
