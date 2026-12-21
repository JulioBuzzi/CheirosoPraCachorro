import { hmacSha256Hex, safeEqual } from "@/lib/crypto";

/**
 * Validação da assinatura `x-signature` dos webhooks do Mercado Pago.
 * Manifesto: `id:{data.id};request-id:{x-request-id};ts:{ts};`
 * (partes ausentes são omitidas, conforme documentação oficial).
 */
export function parseSignatureHeader(header: string | null): { ts: string; v1: string } | null {
  if (!header) return null;
  const parts = Object.fromEntries(
    header.split(",").map((p) => {
      const [k, ...v] = p.split("=");
      return [k?.trim(), v.join("=").trim()];
    }),
  );
  if (!parts.ts || !parts.v1) return null;
  return { ts: parts.ts, v1: parts.v1 };
}

export function buildManifest(dataId: string | null, requestId: string | null, ts: string) {
  let m = "";
  if (dataId) m += `id:${/^[a-z0-9]+$/i.test(dataId) ? dataId.toLowerCase() : dataId};`;
  if (requestId) m += `request-id:${requestId};`;
  m += `ts:${ts};`;
  return m;
}

export function verifyMercadoPagoSignature(opts: {
  secret: string;
  xSignature: string | null;
  xRequestId: string | null;
  dataId: string | null;
}): boolean {
  const parsed = parseSignatureHeader(opts.xSignature);
  if (!parsed) return false;
  const expected = hmacSha256Hex(opts.secret, buildManifest(opts.dataId, opts.xRequestId, parsed.ts));
  return safeEqual(expected, parsed.v1.toLowerCase());
}
