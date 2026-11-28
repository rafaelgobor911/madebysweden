import { ImageResponse } from "next/og";

export const alt = "Made by Sweden: a comunidade Volvo no Brasil";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Default social card: text only, Granito colors, no Volvo brand elements. */
export default function OpengraphImage() {
  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        justifyContent: "space-between",
        background: "#ffffff",
        color: "#15171a",
        padding: "72px 80px",
      }}
    >
      <div style={{ display: "flex", flexDirection: "column", lineHeight: 0.95 }}>
        <span style={{ fontSize: 40, opacity: 0.7 }}>Made by</span>
        <span style={{ fontSize: 120, fontWeight: 800, letterSpacing: "-0.04em" }}>Sweden</span>
      </div>
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
        <span style={{ fontSize: 40, maxWidth: 760 }}>
          Notícias, guias e o fórum dos entusiastas Volvo no Brasil
        </span>
        <span style={{ width: 120, height: 24, background: "#2d5d50" }} />
      </div>
    </div>,
    size,
  );
}
