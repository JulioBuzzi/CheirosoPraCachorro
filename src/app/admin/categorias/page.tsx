import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle } from "@/components/admin/AdminShell";
import { EntityForm, type Field } from "@/components/admin/EntityForm";
import { ActionButton } from "@/components/admin/AdminActions";

const fields: Field[] = [
  { name: "name", label: "Nome", type: "text", required: true },
  { name: "icon", label: "Ícone (emoji)", type: "text" },
  { name: "slug", label: "Endereço (slug)", type: "text" },
  { name: "sortOrder", label: "Ordem", type: "int" },
  { name: "description", label: "Descrição", type: "textarea" },
  { name: "active", label: "Ativa", type: "bool" },
];

export default async function Categories() {
  await pageRequireStaff("/admin/categorias", "categories:write");
  const cats = await prisma.category.findMany({ orderBy: { sortOrder: "asc" }, include: { _count: { select: { products: true } } } });
  return (
    <div className="max-w-4xl space-y-6">
      <AdminTitle title="Categorias" />
      <details className="card p-6">
        <summary className="cursor-pointer font-display text-xl font-bold">+ Nova categoria</summary>
        <div className="mt-4">
          <EntityForm url="/api/admin/categories" fields={fields} resetOnSuccess initial={{ name: "", icon: "🐾", slug: "", sortOrder: String(cats.length), description: "", active: true }} />
        </div>
      </details>
      {cats.map((c) => (
        <details key={c.id} className="card p-6">
          <summary className="flex cursor-pointer flex-wrap items-center gap-2 font-semibold">
            <span aria-hidden="true">{c.icon}</span> {c.name} <span className="text-sm text-ink-soft">({c._count.products} produtos)</span>
            {!c.active && <span className="badge bg-gray-100">Inativa</span>}
          </summary>
          <div className="mt-4 space-y-4">
            <EntityForm url={`/api/admin/categories/${c.id}`} method="PUT" fields={fields} initial={{ name: c.name, icon: c.icon ?? "", slug: c.slug, sortOrder: String(c.sortOrder), description: c.description ?? "", active: c.active }} />
            {c._count.products === 0 && <ActionButton url={`/api/admin/categories/${c.id}`} method="DELETE" label="Excluir categoria" confirm="Excluir esta categoria?" className="btn-danger btn-sm" />}
          </div>
        </details>
      ))}
    </div>
  );
}
