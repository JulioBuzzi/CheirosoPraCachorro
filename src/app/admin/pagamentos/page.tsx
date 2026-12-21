import Link from "next/link";
import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle, Table } from "@/components/admin/AdminShell";
import { PAYMENT_METHOD, PAYMENT_STATUS } from "@/lib/labels";
import { formatBRL } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { mercadoPagoGateway } from "@/server/payments/mercadopago";
import { env } from "@/lib/env";

export default async function Payments() {
  await pageRequireStaff("/admin/pagamentos", "payments:view");
  const [payments, events] = await Promise.all([
    prisma.payment.findMany({ orderBy: { updatedAt: "desc" }, take: 200, include: { order: { select: { id: true, number: true } } } }),
    prisma.webhookEvent.findMany({ orderBy: { receivedAt: "desc" }, take: 20 }),
  ]);
  const e = env();
  return (
    <div className="space-y-6">
      <AdminTitle title="Pagamentos" />
      <div className="card grid gap-2 p-5 text-sm sm:grid-cols-3">
        <p><strong>Modo:</strong> {e.MERCADOPAGO_MODE === "production" ? "Produção" : "Teste (sandbox)"}</p>
        <p><strong>Credenciais:</strong> {mercadoPagoGateway.isConfigured() ? "configuradas ✅" : "não configuradas ⚠️"}</p>
        <p><strong>Segredo do webhook:</strong> {e.MERCADOPAGO_WEBHOOK_SECRET ? "configurado ✅" : "não configurado ⚠️"}</p>
      </div>
      <Table head={["ID Mercado Pago", "Pedido", "Método", "Status", "Valor", "Atualizado"]} empty={!payments.length}>
        {payments.map((p) => (
          <tr key={p.id}>
            <td className="px-4 py-3">{p.providerPaymentId} {!p.liveMode && <span className="badge bg-yellow-100">teste</span>}</td>
            <td className="px-4 py-3"><Link href={`/admin/pedidos/${p.order.id}`} className="link">#{p.order.number}</Link></td>
            <td className="px-4 py-3">{PAYMENT_METHOD[p.method ?? ""] ?? p.method ?? "—"}</td>
            <td className="px-4 py-3">{PAYMENT_STATUS[p.status]} <span className="text-xs text-ink-soft">{p.statusDetail}</span></td>
            <td className="px-4 py-3">{formatBRL(p.amountCents)}</td>
            <td className="px-4 py-3">{formatDateTime(p.updatedAt)}</td>
          </tr>
        ))}
      </Table>
      <h2 className="font-display text-xl font-bold">Últimas notificações (webhooks)</h2>
      <Table head={["Recebido", "Tópico", "Recurso", "Status", "Erro"]} empty={!events.length}>
        {events.map((ev) => (
          <tr key={ev.id}>
            <td className="px-4 py-3">{formatDateTime(ev.receivedAt)}</td>
            <td className="px-4 py-3">{ev.topic}</td>
            <td className="px-4 py-3">{ev.resourceId}</td>
            <td className="px-4 py-3">{ev.status}</td>
            <td className="px-4 py-3 text-xs">{ev.error ?? ""}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
