import Link from "next/link";
import { pageRequireStaff } from "@/server/auth/current";
import { dashboardStats } from "@/server/admin";
import { AdminTitle, Table } from "@/components/admin/AdminShell";
import { formatBRL } from "@/lib/money";
import { formatDateTime } from "@/lib/time";
import { ORDER_STATUS } from "@/lib/labels";
import { mercadoPagoGateway } from "@/server/payments/mercadopago";
import { getSettings } from "@/server/settings";
import { can } from "@/server/auth/permissions";
import { expirePendingOrders } from "@/server/orders";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ negado?: string }> }) {
  const user = await pageRequireStaff("/admin", "dashboard:view");
  await expirePendingOrders().catch(() => 0);
  const [s, settings, sp] = await Promise.all([dashboardStats(), getSettings(), searchParams]);
  const isAdmin = can(user.role, "settings:write");
  const cards = [
    { label: "Faturamento no mês", value: formatBRL(s.revenueMonthCents), icon: "💰" },
    { label: "Faturamento total", value: formatBRL(s.revenueAllCents), icon: "📈" },
    { label: "Pedidos no mês", value: String(s.ordersMonth), icon: "🧾" },
    { label: "Pedidos a preparar", value: String(s.pendingOrders), icon: "📦" },
    { label: "Agendamentos futuros", value: String(s.appointmentsUpcoming), icon: "📅" },
    { label: "Pedidos pagos (total)", value: String(s.paidOrders), icon: "✅" },
  ];
  return (
    <div className="space-y-8">
      <AdminTitle title={`Olá, ${user.name.split(" ")[0]}!`} />
      {sp.negado && <p className="rounded-2xl bg-red-50 p-4 text-red-800">Você não tem permissão para acessar aquela área.</p>}
      {isAdmin && (!mercadoPagoGateway.isConfigured() || !settings.whatsappNumber) && (
        <div className="space-y-1 rounded-2xl bg-yellow-50 p-4 text-yellow-900 ring-1 ring-yellow-200">
          <p className="font-bold">Configuração pendente</p>
          {!mercadoPagoGateway.isConfigured() && <p>• Mercado Pago sem credenciais: o checkout fica desativado até configurar as variáveis de ambiente.</p>}
          {!settings.whatsappNumber && <p>• Número de WhatsApp não definido: <Link href="/admin/configuracoes" className="link">configure aqui</Link>.</p>}
        </div>
      )}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {cards.map((c) => (
          <div key={c.label} className="card flex items-center gap-4 p-5">
            <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-pink-50 text-2xl" aria-hidden="true">{c.icon}</span>
            <div>
              <p className="text-sm text-ink-soft">{c.label}</p>
              <p className="font-display text-2xl font-bold">{c.value}</p>
            </div>
          </div>
        ))}
      </div>
      <div className="grid gap-6 xl:grid-cols-2">
        <section>
          <h2 className="mb-3 font-display text-xl font-bold">Últimas vendas</h2>
          <Table head={["Pedido", "Cliente", "Total", "Status", "Pago em"]} empty={s.recentSales.length === 0}>
            {s.recentSales.map((o) => (
              <tr key={o.id}>
                <td className="px-4 py-3"><Link href={`/admin/pedidos/${o.id}`} className="link">#{o.number}</Link></td>
                <td className="px-4 py-3">{o.customerName}</td>
                <td className="px-4 py-3">{formatBRL(o.totalCents)}</td>
                <td className="px-4 py-3"><span className={`badge ${ORDER_STATUS[o.status].color}`}>{ORDER_STATUS[o.status].label}</span></td>
                <td className="px-4 py-3">{o.paidAt ? formatDateTime(o.paidAt) : "—"}</td>
              </tr>
            ))}
          </Table>
        </section>
        <section>
          <h2 className="mb-3 font-display text-xl font-bold">Estoque baixo (≤ {s.lowStockThreshold})</h2>
          <Table head={["Produto", "SKU", "Estoque"]} empty={s.lowStock.length === 0}>
            {s.lowStock.map((p) => (
              <tr key={p.id}>
                <td className="px-4 py-3"><Link href={`/admin/produtos/${p.id}`} className="link">{p.name}</Link></td>
                <td className="px-4 py-3">{p.sku}</td>
                <td className={`px-4 py-3 font-bold ${p.stock === 0 ? "text-red-700" : "text-yellow-800"}`}>{p.stock}</td>
              </tr>
            ))}
          </Table>
        </section>
        <section className="xl:col-span-2">
          <h2 className="mb-3 font-display text-xl font-bold">Produtos mais vendidos</h2>
          <Table head={["Produto", "Unidades", "Receita"]} empty={s.topProducts.length === 0}>
            {s.topProducts.map((p) => (
              <tr key={p.productId}>
                <td className="px-4 py-3">{p.name}</td>
                <td className="px-4 py-3">{p._sum.quantity}</td>
                <td className="px-4 py-3">{formatBRL(p._sum.totalCents ?? 0)}</td>
              </tr>
            ))}
          </Table>
        </section>
      </div>
    </div>
  );
}
