import { ImageResponse } from "next/og";

export const alt = "Cheiroso pra Cachorro — Pet shop, banho e tosa";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "linear-gradient(135deg, #FFF5F8 0%, #E8F5FD 100%)", fontFamily: "sans-serif" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 48 }}>
          <div style={{ width: 260, height: 260, borderRadius: 130, background: "#65B9ED", display: "flex", alignItems: "center", justifyContent: "center", position: "relative" }}>
            <div style={{ position: "absolute", left: 30, top: 80, width: 70, height: 130, borderRadius: 40, background: "#319BD5", transform: "rotate(22deg)" }} />
            <div style={{ position: "absolute", right: 30, top: 80, width: 70, height: 130, borderRadius: 40, background: "#319BD5", transform: "rotate(-22deg)" }} />
            <div style={{ width: 160, height: 160, borderRadius: 80, background: "#fff", display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", marginTop: 20 }}>
              <div style={{ display: "flex", gap: 44 }}>
                <div style={{ width: 22, height: 22, borderRadius: 11, background: "#384454" }} />
                <div style={{ width: 22, height: 22, borderRadius: 11, background: "#384454" }} />
              </div>
              <div style={{ width: 34, height: 24, borderRadius: 12, background: "#384454", marginTop: 14 }} />
              <div style={{ width: 18, height: 24, borderRadius: 9, background: "#F49AC2", marginTop: 8 }} />
            </div>
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 96, fontWeight: 800, color: "#1A6FA6", lineHeight: 1 }}>Cheiroso</div>
            <div style={{ fontSize: 64, fontWeight: 700, color: "#E57AA9" }}>pra Cachorro</div>
            <div style={{ fontSize: 34, color: "#384454", marginTop: 24 }}>Seu pet merece todo carinho do mundo!</div>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
