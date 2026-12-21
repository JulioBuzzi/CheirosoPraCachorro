const brl = new Intl.NumberFormat("pt-BR", { style: "currency", currency: "BRL" });

/** Formata centavos como R$ 0,00 */
export function formatBRL(cents: number): string {
  // Intl usa espaço não separável; normalizamos para espaço comum.
  return brl.format(cents / 100).replace(/\u00a0/g, " ");
}

/** Converte "12,90" | "12.90" | 12.9 em centavos inteiros. */
export function toCents(value: string | number): number {
  if (typeof value === "number") return Math.round(value * 100);
  const clean = value.trim().replace(/[R$\s]/g, "");
  const normalized = clean.includes(",") ? clean.replace(/\./g, "").replace(",", ".") : clean;
  const n = Number(normalized);
  if (!Number.isFinite(n)) throw new Error("Valor monetário inválido");
  return Math.round(n * 100);
}

export function centsToInput(cents: number | null | undefined): string {
  if (cents == null) return "";
  return (cents / 100).toFixed(2).replace(".", ",");
}
