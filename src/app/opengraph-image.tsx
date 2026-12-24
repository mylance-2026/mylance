import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { OPENING_SOON } from "@/lib/opening";

/** The picture shown when a Mylance link is shared (WhatsApp, LinkedIn, X, Slack…). */
export const alt = OPENING_SOON ? "Mylance — Opening soon. Connect, grow, succeed." : "Mylance — Hire skilled freelancers from India. Connect, grow, succeed.";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpengraphImage() {
  const logo = await readFile(join(process.cwd(), "public", "logo.png"));
  const src = `data:image/png;base64,${logo.toString("base64")}`;
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", padding: "0 90px", background: "#090d18", position: "relative", fontFamily: "sans-serif" }}>
        <div style={{ position: "absolute", left: -200, top: -260, width: 760, height: 760, borderRadius: 9999, background: "radial-gradient(circle, rgba(59,130,246,0.55), rgba(59,130,246,0) 65%)", display: "flex" }} />
        <div style={{ position: "absolute", right: -160, bottom: -300, width: 700, height: 700, borderRadius: 9999, background: "radial-gradient(circle, rgba(29,78,216,0.7), rgba(29,78,216,0) 65%)", display: "flex" }} />
        <div style={{ display: "flex", flexDirection: "column", flex: 1, position: "relative" }}>
          <div style={{ display: "flex", fontSize: 34, letterSpacing: 0, color: "#93c5fd", fontWeight: 400 }}>mylance</div>
          <div style={{ display: "flex", fontSize: 68, fontWeight: 800, color: "#f8fafc", lineHeight: 1.05, marginTop: 24, maxWidth: 700 }}>{OPENING_SOON ? "Opening soon." : "Hire skilled freelancers from India."}</div>
          <div style={{ display: "flex", fontSize: 30, color: "#94a3b8", marginTop: 28 }}>Connect · Grow · Succeed</div>
        </div>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} width={330} height={227} alt="" style={{ position: "relative" }} />
      </div>
    ),
    size,
  );
}
