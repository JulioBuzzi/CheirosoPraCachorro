import { formatBRL } from "@/lib/money";
import type { CartData } from "./types";

export function Summary({ data, children }: { data: CartData; children?: React.ReactNode }) {
  return (
    <div className="card space-y-3 p-6">
      <h2 className="font-display text-xl font-bold">Resumo</h2>
      <dl className="space-y-2">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatBRL(data.subtotalCents)}</dd></div>
        {data.discountCents > 0 && (
          <div className="flex justify-between text-pink-700"><dt>Desconto {data.coupon ? `(${data.coupon.code})` : ""}</dt><dd>− {formatBRL(data.discountCents)}</dd></div>
        )}
        <div className="flex justify-between">
          <dt>Entrega</dt>
          <dd>{data.shipping ? (data.shippingCents === 0 ? "Grátis" : formatBRL(data.shippingCents)) : "—"}</dd>
        </div>
        {data.shipping?.estimatedDays && <p className="text-right text-xs text-ink-soft">{data.shipping.estimatedDays}</p>}
        <div className="flex justify-between border-t border-brand-100 pt-3 font-display text-2xl font-bold">
          <dt>Total</dt>
          <dd>{formatBRL(data.totalCents)}</dd>
        </div>
      </dl>
      {children}
    </div>
  );
}
