import { ImageResponse } from "next/og";

export const size = { width: 64, height: 64 };
export const contentType = "image/png";

/**
 * Browser tab icon (provisional, Phase 8): the "S" of the wordmark on the
 * footer's ink. Text only, no Volvo brand elements (rule 1).
 */
export default function Icon() {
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
        fontSize: 52,
        fontWeight: 800,
        letterSpacing: "-0.04em",
      }}
    >
      S
    </div>,
    size,
  );
}
