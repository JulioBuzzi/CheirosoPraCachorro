import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle, Table } from "@/components/admin/AdminShell";
import { formatDateTime } from "@/lib/time";

export default async function Customers({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await pageRequireStaff("/admin/clientes", "customers:view");
  const sp = await searchParams;
  const where: Prisma.UserWhereInput = { role: "CUSTOMER" };
  if (sp.q) where.OR = [{ name: { contains: sp.q.slice(0, 80), mode: "insensitive" } }, { email: { contains: sp.q.slice(0, 80), mode: "insensitive" } }, { phone: { contains: sp.q.replace(/\D/g, "").slice(0, 13) || "__" } }];
  const customers = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 200,
    select: { id: true, name: true, email: true, phone: true, createdAt: true, active: true, _count: { select: { orders: true, appointments: true } } },
  });
  return (
    <div>
      <AdminTitle title="Clientes" />
      <form className="mb-4 flex gap-2">
        <input name="q" defaultValue={sp.q} className="input max-w-xs" placeholder="Nome, e-mail ou telefone" aria-label="Buscar" />
        <button className="btn-secondary btn-sm">Buscar</button>
      </form>
      <Table head={["Nome", "E-mail", "Telefone", "Pedidos", "Agendamentos", "Desde"]} empty={!customers.length}>
        {customers.map((c) => (
          <tr key={c.id}>
            <td className="px-4 py-3">{c.name} {!c.active && <span className="badge bg-gray-100">inativo</span>}</td>
            <td className="px-4 py-3">{c.email}</td>
            <td className="px-4 py-3">{c.phone}</td>
            <td className="px-4 py-3">{c._count.orders}</td>
            <td className="px-4 py-3">{c._count.appointments}</td>
            <td className="px-4 py-3">{formatDateTime(c.createdAt)}</td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
