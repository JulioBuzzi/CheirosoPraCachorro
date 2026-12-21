import type { Metadata } from "next";
import Link from "next/link";
import { pageRequireUser } from "@/server/auth/current";
import { listOwnOrders } from "@/server/orders";
import { AccountShell } from "@/components/account/AccountNav";
import { StatusBadge } from "@/components/orders/OrderDetails";
import { formatBRL } from "@/lib/money";
import { formatDateTime } from "@/lib/time";

export const metadata: Metadata = { title: "Meus pedidos", robots: { index: false } };

export default async function OrdersPage() {
  const user = await pageRequireUser("/conta/pedidos");
  const orders = await listOwnOrders(user.id);
  return (
    <AccountShell active="pedidos" title="Meus pedidos">
      {orders.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-5xl" aria-hidden="true">📦</p>
          <p className="mt-3 font-display text-xl font-bold">Você ainda não fez pedidos</p>
          <Link href="/produtos" className="btn-primary mt-5">Ir para a loja</Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {orders.map((o) => (
            <li key={o.id}>
              <Link href={`/conta/pedidos/${o.id}`} className="card flex flex-wrap items-center justify-between gap-3 p-5 hover:ring-brand">
                <div>
                  <p className="font-display text-lg font-bold">Pedido #{o.number}</p>
                  <p className="text-sm text-ink-soft">{formatDateTime(o.createdAt)} • {o.items.reduce((s, i) => s + i.quantity, 0)} item(ns)</p>
                </div>
                <div className="flex items-center gap-3">
                  <StatusBadge status={o.status} />
                  <span className="font-bold">{formatBRL(o.totalCents)}</span>
                </div>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </AccountShell>
  );
}
