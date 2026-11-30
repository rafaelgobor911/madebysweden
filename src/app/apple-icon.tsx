import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

/**
 * Home screen icon on iPhone and iPad (provisional, Phase 8): the "S" of the wordmark on the
 * footer's ink. Text only, no Volvo brand elements (rule 1).
 */
export default function AppleIcon() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        background: "#15171a",
        color: "#ffffff",
        fontSize: 140,
        fontWeight: 800,
        letterSpacing: "-0.04em",
      }}
    >
      S
    </div>,
    size,
  );
}
