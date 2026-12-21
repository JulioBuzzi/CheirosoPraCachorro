import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle } from "@/components/admin/AdminShell";
import { OrderDetails } from "@/components/orders/OrderDetails";
import { ActionButton, NotesForm } from "@/components/admin/AdminActions";
import { WhatsAppLink } from "@/components/whatsapp";
import { allowedTransitions } from "@/server/orders";
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from "@/lib/labels";
import { formatBRL } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { can } from "@/server/auth/permissions";

export default async function AdminOrder({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await pageRequireStaff(`/admin/pedidos/${id}`, "orders:view");
  const order = await prisma.order.findUnique({ where: { id }, include: { items: true, payments: { orderBy: { createdAt: "desc" } } } });
  if (!order) notFound();
  const canWrite = can(user.role, "orders:write");
  const phone = order.customerPhone.length <= 11 ? `55${order.customerPhone}` : order.customerPhone;
  return (
    <div className="max-w-4xl space-y-6">
      <AdminTitle title={`Pedido #${order.number}`}>
        <WhatsAppLink number={phone} message={`Olá, ${order.customerName.split(" ")[0]}! Aqui é do Cheiroso pra Cachorro, sobre o seu pedido #${order.number}.`}>
          Chamar cliente
        </WhatsAppLink>
      </AdminTitle>
      <OrderDetails order={order} />
      <section className="card space-y-2 p-6 text-sm">
        <h2 className="font-display text-xl font-bold">Cliente</h2>
        <p>{order.customerName} • {order.customerEmail} • {order.customerPhone}</p>
        {order.notes && <p><strong>Observação do cliente:</strong> {order.notes}</p>}
        <p>Prazo de pagamento: {formatDateTime(order.expiresAt)}</p>
      </section>
      {canWrite && (
        <section className="card space-y-4 p-6">
          <h2 className="font-display text-xl font-bold">Atualizar pedido</h2>
          <p className="text-sm text-ink-soft">O status de pagamento só muda pela confirmação do Mercado Pago — nunca manualmente.</p>
          <div className="flex flex-wrap gap-2">
            {allowedTransitions(order.status).map((s) => (
              <ActionButton
                key={s}
                url={`/api/admin/orders/${order.id}`}
                body={{ status: s }}
                label={`Marcar como “${ORDER_STATUS[s].label}”`}
                confirm={s === "CANCELLED" ? "Cancelar o pedido e devolver o estoque?" : undefined}
                className={s === "CANCELLED" ? "btn-danger btn-sm" : "btn-secondary btn-sm"}
              />
            ))}
            <ActionButton url={`/api/admin/orders/${order.id}/sync`} method="POST" label="Reconsultar pagamento no Mercado Pago" />
          </div>
          <NotesForm url={`/api/admin/orders/${order.id}`} initial={order.adminNotes ?? ""} status={order.status} />
        </section>
      )}
      <section className="card p-6">
        <h2 className="mb-3 font-display text-xl font-bold">Transações</h2>
        {order.payments.length === 0 ? (
          <p className="text-ink-soft">Nenhuma transação registrada ainda.</p>
        ) : (
          <ul className="space-y-2 text-sm">
            {order.payments.map((p) => (
              <li key={p.id} className="flex flex-wrap justify-between gap-2 border-b border-brand-100 pb-2">
                <span>MP #{p.providerPaymentId} • {PAYMENT_METHOD[p.method ?? ""] ?? p.method} • {formatDateTime(p.updatedAt)} {!p.liveMode && <span className="badge bg-yellow-100">teste</span>}</span>
                <span className="font-semibold">{PAYMENT_STATUS[p.status]} ({p.statusDetail ?? "—"}) — {formatBRL(p.amountCents)}</span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
