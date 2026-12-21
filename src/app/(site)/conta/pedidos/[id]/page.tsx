import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { pageRequireUser } from "@/server/auth/current";
import { getOwnOrder } from "@/server/orders";
import { getSettings } from "@/server/settings";
import { AccountShell } from "@/components/account/AccountNav";
import { OrderDetails } from "@/components/orders/OrderDetails";
import { ConfirmAction } from "@/components/account/AccountActions";
import { WhatsAppLink } from "@/components/whatsapp";
import { idSchema } from "@/lib/validation";
import { formatDateTime } from "@/lib/time";
import { PAYMENT_METHOD, PAYMENT_STATUS } from "@/lib/labels";
import { formatBRL } from "@/lib/money";

export const metadata: Metadata = { title: "Pedido", robots: { index: false } };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await pageRequireUser(`/conta/pedidos/${id}`);
  const parsed = idSchema.safeParse(id);
  if (!parsed.success) notFound();
  const order = await getOwnOrder(user.id, parsed.data); // filtra pelo dono: outro cliente recebe 404
  if (!order) notFound();
  const settings = await getSettings();
  const canPay = order.status === "PENDING_PAYMENT" && order.paymentStatus !== "APPROVED" && order.checkoutUrl && order.expiresAt > new Date();
  return (
    <AccountShell active="pedidos" title={`Pedido #${order.number}`}>
      <div className="space-y-6">
        <OrderDetails order={order} />
        {order.status === "PENDING_PAYMENT" && (
          <p className="rounded-2xl bg-yellow-50 p-4 text-yellow-900">
            Aguardando confirmação do pagamento. Prazo para pagar: {formatDateTime(order.expiresAt)}.
          </p>
        )}
        {order.payments.length > 0 && (
          <div className="card p-6">
            <h2 className="mb-3 font-display text-xl font-bold">Pagamentos</h2>
            <ul className="space-y-2 text-sm">
              {order.payments.map((p) => (
                <li key={p.id} className="flex flex-wrap justify-between gap-2">
                  <span>{PAYMENT_METHOD[p.method ?? ""] ?? p.method ?? "—"} • {formatDateTime(p.createdAt)}</span>
                  <span className="font-semibold">{PAYMENT_STATUS[p.status]} — {formatBRL(p.amountCents)}</span>
                </li>
              ))}
            </ul>
          </div>
        )}
        <div className="flex flex-wrap gap-3">
          {canPay && <a href={order.checkoutUrl!} className="btn-primary">Pagar agora</a>}
          {order.status === "PENDING_PAYMENT" && order.paymentStatus !== "IN_PROCESS" && (
            <ConfirmAction url={`/api/orders/${order.id}/cancel`} label="Cancelar pedido" confirmText="Deseja mesmo cancelar este pedido?" success="Pedido cancelado." />
          )}
          <WhatsAppLink number={settings.whatsappNumber} message={`Olá! Gostaria de falar sobre o pedido #${order.number}.`}>
            Falar sobre este pedido
          </WhatsAppLink>
        </div>
      </div>
    </AccountShell>
  );
}
