import { NextResponse, type NextRequest } from "next/server";
import { handleMercadoPagoWebhook } from "@/server/payments/webhook";
import { mercadoPagoGateway } from "@/server/payments/mercadopago";
import { logger } from "@/lib/logger";

export async function POST(req: NextRequest) {
  let body: unknown = {};
  try {
    const text = await req.text();
    if (text.length > 50_000) return NextResponse.json({ error: "too large" }, { status: 413 });
    body = text ? JSON.parse(text) : {};
  } catch {
    body = {};
  }
  try {
    const res = await handleMercadoPagoWebhook({ url: req.nextUrl, headers: req.headers, body }, mercadoPagoGateway);
    return NextResponse.json(res.body, { status: res.status });
  } catch (e) {
    logger.error("mp_webhook_error", { error: e instanceof Error ? e.message : String(e) });
    return NextResponse.json({ error: "error" }, { status: 500 });
  }
}
