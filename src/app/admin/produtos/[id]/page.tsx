import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle, Table } from "@/components/admin/AdminShell";
import { EntityForm } from "@/components/admin/EntityForm";
import { DeleteButton, StockAdjust } from "@/components/admin/AdminActions";
import { productFields } from "@/components/admin/forms";
import { can } from "@/server/auth/permissions";
import { centsToInput } from "@/lib/money";
import { formatDateTime } from "@/lib/time";

export default async function EditProduct({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await pageRequireStaff(`/admin/produtos/${id}`, "products:write");
  const [p, categories, movements] = await Promise.all([
    prisma.product.findUnique({ where: { id }, include: { images: { orderBy: { position: "asc" } }, _count: { select: { orderItems: true } } } }),
    prisma.category.findMany({ orderBy: { sortOrder: "asc" } }),
    prisma.stockMovement.findMany({ where: { productId: id }, orderBy: { createdAt: "desc" }, take: 20 }),
  ]);
  if (!p) notFound();
  const canEditPrices = can(user.role, "prices:write");
  return (
    <div className="max-w-4xl space-y-6">
      <AdminTitle title={p.name}>
        {p.active && <Link href={`/produtos/${p.slug}`} className="btn-outline btn-sm" target="_blank">Ver na loja</Link>}
      </AdminTitle>
      <section className="card space-y-4 p-6">
        <h2 className="font-display text-xl font-bold">Estoque atual: {p.stock}</h2>
        {can(user.role, "stock:write") && <StockAdjust productId={p.id} currentStock={p.stock} />}
        <Table head={["Data", "Movimento", "Motivo"]} empty={!movements.length}>
          {movements.map((m) => (
            <tr key={m.id}>
              <td className="px-4 py-2">{formatDateTime(m.createdAt)}</td>
              <td className={`px-4 py-2 font-bold ${m.delta > 0 ? "text-green-700" : "text-red-700"}`}>{m.delta > 0 ? `+${m.delta}` : m.delta}</td>
              <td className="px-4 py-2">{m.reason}</td>
            </tr>
          ))}
        </Table>
      </section>
      <section className="card p-6">
        <h2 className="mb-4 font-display text-xl font-bold">Dados do produto</h2>
        <EntityForm
          url={`/api/admin/products/${p.id}`}
          method="PUT"
          fields={productFields(categories, { isNew: false, canEditPrices })}
          extra={{ stock: p.stock, ...(canEditPrices ? {} : { priceCents: p.priceCents, promoPriceCents: p.promoPriceCents }) }}
          initial={{
            name: p.name,
            description: p.description,
            categoryId: p.categoryId,
            sku: p.sku,
            priceCents: centsToInput(p.priceCents),
            promoPriceCents: centsToInput(p.promoPriceCents),
            slug: p.slug,
            weightGrams: p.weightGrams ?? "",
            lengthCm: p.lengthCm ?? "",
            widthCm: p.widthCm ?? "",
            heightCm: p.heightCm ?? "",
            active: p.active,
            featured: p.featured,
            images: p.images.map((i) => ({ url: i.url, alt: i.alt })),
          }}
        />
      </section>
      {can(user.role, "products:delete") && (
        <section className="card border-2 border-red-100 p-6">
          <h2 className="font-display text-xl font-bold">Excluir produto</h2>
          {p._count.orderItems > 0 ? (
            <p className="mt-2 text-ink-soft">
              Este produto já aparece em {p._count.orderItems} {p._count.orderItems === 1 ? "pedido" : "pedidos"}, então não pode ser excluído (o histórico de vendas precisa dele).
              Para tirá-lo da loja, desmarque <strong>Ativo</strong> acima e salve.
            </p>
          ) : (
            <div className="mt-2 flex flex-wrap items-center justify-between gap-3">
              <p className="text-ink-soft">Apaga o produto, as fotos cadastradas e o histórico de estoque. Não dá para desfazer.</p>
              <DeleteButton url={`/api/admin/products/${p.id}`} itemName={p.name} redirectTo="/admin/produtos" label="Excluir produto" />
            </div>
          )}
        </section>
      )}
    </div>
  );
}
