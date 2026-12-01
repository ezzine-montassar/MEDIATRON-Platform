import { ImageResponse } from "next/og";

export const runtime = "edge";
export const size = { width: 32, height: 32 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          background: "#0a1220",
          borderRadius: 6,
        }}
      >
        <svg width="20" height="20" viewBox="0 0 34 34" fill="none">
          <path d="M9 23V11l8 7 8-7v12" stroke="#c6ff18" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" fill="none" />
        </svg>
      </div>
    ),
    { ...size },
  );
}
