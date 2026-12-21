import "server-only";
import { NextResponse, type NextRequest } from "next/server";
import { ZodError } from "zod";
import { HttpError, badRequest } from "@/lib/errors";
import { logger } from "@/lib/logger";

type Ctx<P> = { params: Promise<P> };

/**
 * Envolve um handler de rota: converte erros em respostas JSON padronizadas
 * sem vazar detalhes internos.
 */
export function route<P = Record<string, string>>(fn: (req: NextRequest, ctx: Ctx<P>) => Promise<unknown>) {
  return async (req: NextRequest, ctx: Ctx<P>) => {
    try {
      const result = await fn(req, ctx);
      if (result instanceof Response) return result;
      return NextResponse.json(result ?? { ok: true });
    } catch (e) {
      return errorResponse(e, req);
    }
  };
}

export function errorResponse(e: unknown, req?: NextRequest) {
  if (e instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of e.issues) {
      const key = issue.path.join(".") || "_";
      fields[key] ??= issue.message;
    }
    const first = Object.values(fields)[0];
    return NextResponse.json({ error: first ?? "Dados inválidos.", code: "VALIDATION", fields }, { status: 400 });
  }
  if (e instanceof HttpError) {
    return NextResponse.json({ error: e.message, code: e.code }, { status: e.status });
  }
  logger.error("unhandled_api_error", { path: req?.nextUrl.pathname, error: e instanceof Error ? e.message : String(e) });
  return NextResponse.json({ error: "Ocorreu um erro inesperado. Tente novamente." }, { status: 500 });
}

const MAX_JSON_BYTES = 100_000;

export async function readJson(req: NextRequest): Promise<unknown> {
  const len = Number(req.headers.get("content-length") ?? 0);
  if (len > MAX_JSON_BYTES) throw new HttpError(413, "Requisição muito grande.");
  const text = await req.text();
  if (text.length > MAX_JSON_BYTES) throw new HttpError(413, "Requisição muito grande.");
  if (!text) return {};
  try {
    return JSON.parse(text);
  } catch {
    throw badRequest("JSON inválido.");
  }
}

/** IP do cliente (Vercel define x-forwarded-for com o IP real na primeira posição). */
export function clientIp(req: NextRequest): string {
  const fwd = req.headers.get("x-forwarded-for");
  return (fwd?.split(",")[0] ?? req.headers.get("x-real-ip") ?? "unknown").trim().slice(0, 64);
}
