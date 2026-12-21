import { formatBRL } from "@/lib/money";

export function Price({ priceCents, promoPriceCents, size = "md" }: { priceCents: number; promoPriceCents: number | null; size?: "md" | "lg" }) {
  const promo = promoPriceCents != null && promoPriceCents < priceCents;
  const big = size === "lg" ? "text-3xl" : "text-xl";
  return (
    <div className="flex flex-wrap items-baseline gap-x-2">
      {promo && <span className="text-sm text-ink-soft line-through">{formatBRL(priceCents)}</span>}
      <span className={`font-display font-bold ${big} ${promo ? "text-pink-700" : "text-ink"}`}>{formatBRL(promo ? promoPriceCents! : priceCents)}</span>
      {promo && (
        <span className="badge bg-pink-50 text-pink-700 ring-1 ring-pink/40">
          -{Math.round(((priceCents - promoPriceCents!) / priceCents) * 100)}%
        </span>
      )}
    </div>
  );
}
