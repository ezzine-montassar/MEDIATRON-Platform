import { ImageResponse } from "next/og";
import { site } from "@/lib/data/site";

export const runtime = "edge";
export const alt = site.fullName;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px",
          backgroundColor: "#071323",
          backgroundImage: "radial-gradient(circle at 80% 20%, rgba(98,223,230,0.25), transparent 55%)",
        }}
      >
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 16,
            fontFamily: "monospace",
            fontSize: 24,
            letterSpacing: 4,
            textTransform: "uppercase",
            color: "#62dfe6",
          }}
        >
          Research Laboratory
        </div>
        <div
          style={{
            marginTop: 24,
            fontSize: 88,
            fontWeight: 700,
            color: "#f6f8f5",
            display: "flex",
          }}
        >
          MEDIATRON
        </div>
        <div style={{ marginTop: 16, fontSize: 32, color: "#c6ff18", display: "flex" }}>
          Networks &amp; Telecommunications
        </div>
      </div>
    ),
    { ...size },
  );
}
