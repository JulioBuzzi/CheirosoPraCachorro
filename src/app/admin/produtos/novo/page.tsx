import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle } from "@/components/admin/AdminShell";
import { EntityForm } from "@/components/admin/EntityForm";
import { productFields } from "@/components/admin/forms";
import { can } from "@/server/auth/permissions";

export default async function NewProduct() {
  const user = await pageRequireStaff("/admin/produtos/novo", "products:write");
  const categories = await prisma.category.findMany({ orderBy: { sortOrder: "asc" } });
  if (!categories.length) return <p className="card p-6">Cadastre uma categoria antes de criar produtos.</p>;
  return (
    <div className="max-w-4xl">
      <AdminTitle title="Novo produto" />
      <div className="card p-6">
        <EntityForm
          url="/api/admin/products"
          redirectTo="/admin/produtos"
          fields={productFields(categories, { isNew: true, canEditPrices: can(user.role, "prices:write") })}
          initial={{ name: "", description: "", categoryId: categories[0].id, sku: "", priceCents: "", promoPriceCents: "", stock: "0", slug: "", active: true, featured: false, images: [] }}
        />
      </div>
    </div>
  );
}
