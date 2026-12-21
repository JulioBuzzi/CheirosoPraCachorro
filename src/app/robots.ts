import type { MetadataRoute } from "next";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const base = (process.env.APP_URL ?? "http://localhost:3000").replace(/\/$/, "");
  const production = process.env.APP_ENV === "production";
  return {
    rules: production
      ? [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/conta", "/checkout", "/carrinho", "/pagamento", "/pedido-recebido"] }]
      : [{ userAgent: "*", disallow: "/" }], // não indexar ambientes de teste
    sitemap: `${base}/sitemap.xml`,
  };
}
