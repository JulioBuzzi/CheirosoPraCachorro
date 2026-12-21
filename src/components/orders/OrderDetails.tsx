import { formatBRL } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { ORDER_STATUS, PAYMENT_STATUS } from "@/lib/labels";
import type { Order, OrderItem } from "@prisma/client";

export function StatusBadge({ status }: { status: Order["status"] }) {
  const s = ORDER_STATUS[status];
  return <span className={`badge ${s.color}`}>{s.label}</span>;
}

export function OrderDetails({ order }: { order: Order & { items: OrderItem[] } }) {
  return (
    <div className="card space-y-5 p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-2xl font-bold">Pedido #{order.number}</h2>
          <p className="text-sm text-ink-soft">Feito em {formatDateTime(order.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <StatusBadge status={order.status} />
          <span className="badge bg-pink-50 text-ink">Pagamento: {PAYMENT_STATUS[order.paymentStatus]}</span>
        </div>
      </div>
      <ul className="divide-y divide-brand-100">
        {order.items.map((i) => (
          <li key={i.id} className="flex justify-between gap-3 py-2">
            <span>{i.quantity}× {i.name}</span>
            <span className="font-semibold">{formatBRL(i.totalCents)}</span>
          </li>
        ))}
      </ul>
      <dl className="space-y-1 border-t border-brand-100 pt-3 text-sm">
        <div className="flex justify-between"><dt>Subtotal</dt><dd>{formatBRL(order.subtotalCents)}</dd></div>
        {order.discountCents > 0 && <div className="flex justify-between text-pink-700"><dt>Desconto ({order.couponCode})</dt><dd>− {formatBRL(order.discountCents)}</dd></div>}
        <div className="flex justify-between"><dt>{order.shippingMethod === "PICKUP" ? "Retirada na loja" : "Entrega"}</dt><dd>{order.shippingCents ? formatBRL(order.shippingCents) : "Grátis"}</dd></div>
        <div className="flex justify-between font-display text-xl font-bold"><dt>Total</dt><dd>{formatBRL(order.totalCents)}</dd></div>
      </dl>
      {order.shippingMethod === "DELIVERY" && (
        <p className="text-sm text-ink-soft">
          Entrega em: {order.street}, {order.addressNumber}
          {order.complement ? ` — ${order.complement}` : ""} — {order.district}, {order.city}/{order.state} — CEP {order.cep}
        </p>
      )}
    </div>
  );
}
