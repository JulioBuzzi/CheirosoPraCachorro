import Link from "next/link";
import type { OrderStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle, Table } from "@/components/admin/AdminShell";
import { ORDER_STATUS, PAYMENT_STATUS } from "@/lib/labels";
import { formatBRL } from "@/lib/money";
import { formatDateTime } from "@/lib/time";

export default async function AdminOrders({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  await pageRequireStaff("/admin/pedidos", "orders:view");
  const sp = await searchParams;
  const where: Prisma.OrderWhereInput = {};
  if (sp.status && sp.status in ORDER_STATUS) where.status = sp.status as OrderStatus;
  if (sp.q) {
    const n = Number(sp.q.replace("#", ""));
    where.OR = [{ customerName: { contains: sp.q.slice(0, 80), mode: "insensitive" } }, { customerEmail: { contains: sp.q.slice(0, 80), mode: "insensitive" } }, ...(Number.isInteger(n) && n > 0 && n < 2 ** 31 ? [{ number: n }] : [])];
  }
  const orders = await prisma.order.findMany({ where, orderBy: { createdAt: "desc" }, take: 200 });
  return (
    <div>
      <AdminTitle title="Pedidos" />
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} className="input max-w-xs" placeholder="Nº, nome ou e-mail" aria-label="Buscar" />
        <select name="status" defaultValue={sp.status ?? ""} className="input max-w-56" aria-label="Status">
          <option value="">Todos os status</option>
          {Object.entries(ORDER_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <button className="btn-secondary btn-sm">Filtrar</button>
      </form>
      <Table head={["Pedido", "Data", "Cliente", "Entrega", "Total", "Status", "Pagamento"]} empty={!orders.length}>
        {orders.map((o) => (
          <tr key={o.id}>
            <td className="px-4 py-3"><Link href={`/admin/pedidos/${o.id}`} className="link">#{o.number}</Link></td>
            <td className="px-4 py-3">{formatDateTime(o.createdAt)}</td>
            <td className="px-4 py-3">{o.customerName}</td>
            <td className="px-4 py-3">{o.shippingMethod === "PICKUP" ? "Retirada" : "Entrega"}</td>
            <td className="px-4 py-3 font-semibold">{formatBRL(o.totalCents)}</td>
            <td className="px-4 py-3"><span className={`badge ${ORDER_STATUS[o.status].color}`}>{ORDER_STATUS[o.status].label}</span></td>
            <td className="px-4 py-3">{PAYMENT_STATUS[o.paymentStatus]}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
