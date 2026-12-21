import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle } from "@/components/admin/AdminShell";
import { EntityForm } from "@/components/admin/EntityForm";
import { serviceFields } from "@/components/admin/forms";
import { can } from "@/server/auth/permissions";
import { centsToInput, formatBRL } from "@/lib/money";

export default async function Services() {
  const user = await pageRequireStaff("/admin/servicos", "services:write");
  const canEditPrices = can(user.role, "prices:write");
  const services = await prisma.service.findMany({ orderBy: { sortOrder: "asc" } });
  return (
    <div className="max-w-4xl space-y-6">
      <AdminTitle title="Serviços" />
      <p className="text-sm text-ink-soft">Os valores iniciais são demonstrativos — ajuste preços, duração e portes conforme a operação da loja.</p>
      {canEditPrices && (
        <details className="card p-6">
          <summary className="cursor-pointer font-display text-xl font-bold">+ Novo serviço</summary>
          <div className="mt-4">
            <EntityForm url="/api/admin/services" fields={serviceFields(true)} resetOnSuccess initial={{ name: "", slug: "", description: "", priceCents: "", priceNote: "a partir de", durationMinutes: "60", sortOrder: String(services.length), sizes: ["PEQUENO", "MEDIO"], imageUrl: "/illustrations/servico-banho.svg", active: true }} />
          </div>
        </details>
      )}
      {services.map((s) => (
        <details key={s.id} className="card p-6">
          <summary className="cursor-pointer font-semibold">
            {s.name} — {formatBRL(s.priceCents)} • {s.durationMinutes} min {!s.active && <span className="badge bg-gray-100">Inativo</span>}
          </summary>
          <div className="mt-4">
            <EntityForm
              url={`/api/admin/services/${s.id}`}
              method="PUT"
              fields={serviceFields(canEditPrices)}
              extra={canEditPrices ? undefined : { priceCents: s.priceCents }}
              initial={{ name: s.name, slug: s.slug, description: s.description, priceCents: centsToInput(s.priceCents), priceNote: s.priceNote ?? "", durationMinutes: String(s.durationMinutes), sortOrder: String(s.sortOrder), sizes: s.sizes, imageUrl: s.imageUrl ?? "", active: s.active }}
            />
          </div>
        </details>
      ))}
    </div>
  );
}
