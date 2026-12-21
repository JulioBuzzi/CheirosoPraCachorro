"use client";

export class ApiError extends Error {
  constructor(public status: number, message: string, public fields?: Record<string, string>, public code?: string) {
    super(message);
  }
}

/** fetch JSON com tratamento de erro padronizado (mesma origem; cookies HttpOnly vão automaticamente). */
export async function api<T = unknown>(url: string, opts: { method?: string; body?: unknown } = {}): Promise<T> {
  const res = await fetch(url, {
    method: opts.method ?? (opts.body ? "POST" : "GET"),
    headers: opts.body !== undefined ? { "Content-Type": "application/json" } : undefined,
    body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined,
    credentials: "same-origin",
    cache: "no-store",
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new ApiError(res.status, data.error ?? "Algo deu errado. Tente novamente.", data.fields, data.code);
  return data as T;
}

export function centsFromInput(v: string): number {
  const clean = v.trim().replace(/[R$\s]/g, "");
  if (!clean) return 0;
  const n = Number(clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean);
  return Number.isFinite(n) ? Math.round(n * 100) : NaN;
}
