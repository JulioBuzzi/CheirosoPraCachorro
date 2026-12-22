import Link from "next/link";
import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle, Table } from "@/components/admin/AdminShell";
import { formatBRL } from "@/lib/money";
import type { Prisma } from "@prisma/client";
import { DeleteButton } from "@/components/admin/AdminActions";
import { can } from "@/server/auth/permissions";

export default async function AdminProducts({ searchParams }: { searchParams: Promise<{ q?: string; status?: string }> }) {
  const user = await pageRequireStaff("/admin/produtos", "products:write");
  const canDelete = can(user.role, "products:delete");
  const sp = await searchParams;
  const where: Prisma.ProductWhereInput = {};
  if (sp.q) where.OR = [{ name: { contains: sp.q.slice(0, 80), mode: "insensitive" } }, { sku: { contains: sp.q.slice(0, 40), mode: "insensitive" } }];
  if (sp.status === "inativos") where.active = false;
  if (sp.status === "sem-estoque") where.stock = 0;
  const products = await prisma.product.findMany({ where, include: { category: true, _count: { select: { orderItems: true } } }, orderBy: { updatedAt: "desc" }, take: 200 });
  return (
    <div>
      <AdminTitle title="Produtos e estoque">
        <Link href="/admin/produtos/novo" className="btn-primary btn-sm">+ Novo produto</Link>
      </AdminTitle>
      <form className="mb-4 flex flex-wrap gap-2">
        <input name="q" defaultValue={sp.q} className="input max-w-xs" placeholder="Buscar por nome ou SKU" aria-label="Buscar" />
        <select name="status" defaultValue={sp.status ?? ""} className="input max-w-48" aria-label="Filtro">
          <option value="">Todos</option>
          <option value="inativos">Inativos</option>
          <option value="sem-estoque">Sem estoque</option>
        </select>
        <button className="btn-secondary btn-sm">Filtrar</button>
      </form>
      <Table head={["Produto", "SKU", "Categoria", "Preço", "Estoque", "Status", ...(canDelete ? [""] : [])]} empty={!products.length}>
        {products.map((p) => (
          <tr key={p.id}>
            <td className="px-4 py-3"><Link href={`/admin/produtos/${p.id}`} className="link">{p.name}</Link>{p.featured && " ⭐"}</td>
            <td className="px-4 py-3">{p.sku}</td>
            <td className="px-4 py-3">{p.category.name}</td>
            <td className="px-4 py-3">{p.promoPriceCents ? <><s className="text-ink-soft">{formatBRL(p.priceCents)}</s> {formatBRL(p.promoPriceCents)}</> : formatBRL(p.priceCents)}</td>
            <td className={`px-4 py-3 font-bold ${p.stock === 0 ? "text-red-700" : ""}`}>{p.stock}</td>
            <td className="px-4 py-3">{p.active ? <span className="badge bg-green-100 text-green-900">Ativo</span> : <span className="badge bg-gray-100">Inativo</span>}</td>
            {canDelete && (
              <td className="px-4 py-3 text-right">
                {p._count.orderItems === 0 ? (
                  <DeleteButton url={`/api/admin/products/${p.id}`} itemName={p.name} label="Excluir" />
                ) : (
                  <span className="text-xs text-ink-soft" title="Já vendido: desative em vez de excluir">Já vendido</span>
                )}
              </td>
            )}
          </tr>
        ))}
      </Table>
    </div>
  );
}
