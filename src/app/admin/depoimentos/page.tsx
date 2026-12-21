import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle } from "@/components/admin/AdminShell";
import { EntityForm, type Field } from "@/components/admin/EntityForm";
import { ActionButton } from "@/components/admin/AdminActions";

const fields: Field[] = [
  { name: "name", label: "Nome do cliente", type: "text", required: true },
  { name: "petName", label: "Nome do pet", type: "text" },
  { name: "text", label: "Depoimento", type: "textarea", required: true },
  { name: "rating", label: "Nota (1 a 5)", type: "int" },
  { name: "active", label: "Exibir no site", type: "bool" },
  { name: "isDemo", label: "É exemplo/demonstração", type: "bool", help: "Exemplos exibem um aviso de “ilustrativo” no site" },
];

export default async function Testimonials() {
  await pageRequireStaff("/admin/depoimentos", "testimonials:write");
  const items = await prisma.testimonial.findMany({ orderBy: { createdAt: "desc" } });
  return (
    <div className="max-w-4xl space-y-6">
      <AdminTitle title="Depoimentos" />
      <p className="text-sm text-ink-soft">Publique apenas avaliações reais, com autorização dos clientes. Remova os exemplos antes de publicar o site.</p>
      <details className="card p-6">
        <summary className="cursor-pointer font-display text-xl font-bold">+ Novo depoimento</summary>
        <div className="mt-4"><EntityForm url="/api/admin/testimonials" fields={fields} resetOnSuccess initial={{ name: "", petName: "", text: "", rating: "5", active: true, isDemo: false }} /></div>
      </details>
      {items.map((t) => (
        <details key={t.id} className="card p-6">
          <summary className="cursor-pointer font-semibold">{t.name} {t.isDemo && <span className="badge bg-yellow-100">exemplo</span>} {!t.active && <span className="badge bg-gray-100">oculto</span>}</summary>
          <div className="mt-4 space-y-3">
            <EntityForm url={`/api/admin/testimonials/${t.id}`} method="PUT" fields={fields} initial={{ name: t.name, petName: t.petName ?? "", text: t.text, rating: String(t.rating), active: t.active, isDemo: t.isDemo }} />
            <ActionButton url={`/api/admin/testimonials/${t.id}`} method="DELETE" label="Excluir" confirm="Excluir este depoimento?" className="btn-danger btn-sm" />
          </div>
        </details>
      ))}
    </div>
  );
}
