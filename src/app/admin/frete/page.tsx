import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle } from "@/components/admin/AdminShell";
import { EntityForm, type Field } from "@/components/admin/EntityForm";
import { ActionButton } from "@/components/admin/AdminActions";
import { centsToInput, formatBRL } from "@/lib/money";

const fields: Field[] = [
  { name: "name", label: "Nome da região", type: "text", required: true, placeholder: "Ex.: Bairros próximos" },
  { name: "estimatedDays", label: "Prazo exibido", type: "text", placeholder: "Ex.: entrega no mesmo dia" },
  { name: "cepStart", label: "CEP inicial", type: "text", required: true },
  { name: "cepEnd", label: "CEP final", type: "text", required: true },
  { name: "priceCents", label: "Valor do frete", type: "money" },
  { name: "freeAboveCents", label: "Frete grátis acima de", type: "money", nullable: true },
  { name: "active", label: "Ativa", type: "bool" },
];

export default async function Shipping() {
  await pageRequireStaff("/admin/frete", "shipping:write");
  const zones = await prisma.shippingZone.findMany({ orderBy: { cepStart: "asc" } });
  return (
    <div className="max-w-4xl space-y-6">
      <AdminTitle title="Frete e entrega" />
      <div className="rounded-2xl bg-brand-50 p-4 text-sm">
        A entrega só é oferecida para CEPs dentro das faixas cadastradas aqui, com o valor que você definir — nenhum preço de frete é inventado pelo sistema.
        Retirada na loja e entrega podem ser ligadas/desligadas em Configurações.
      </div>
      <details className="card p-6" open={zones.length === 0}>
        <summary className="cursor-pointer font-display text-xl font-bold">+ Nova faixa de CEP</summary>
        <div className="mt-4"><EntityForm url="/api/admin/shipping" fields={fields} resetOnSuccess initial={{ name: "", estimatedDays: "", cepStart: "", cepEnd: "", priceCents: "", freeAboveCents: "", active: true }} /></div>
      </details>
      {zones.map((z) => (
        <details key={z.id} className="card p-6">
          <summary className="cursor-pointer font-semibold">
            {z.name}: {z.cepStart}–{z.cepEnd} • {formatBRL(z.priceCents)} {!z.active && <span className="badge bg-gray-100">Inativa</span>}
          </summary>
          <div className="mt-4 space-y-3">
            <EntityForm url={`/api/admin/shipping/${z.id}`} method="PUT" fields={fields} initial={{ name: z.name, estimatedDays: z.estimatedDays ?? "", cepStart: z.cepStart, cepEnd: z.cepEnd, priceCents: centsToInput(z.priceCents), freeAboveCents: centsToInput(z.freeAboveCents), active: z.active }} />
            <ActionButton url={`/api/admin/shipping/${z.id}`} method="DELETE" label="Remover faixa" confirm="Remover esta faixa de entrega?" className="btn-danger btn-sm" />
          </div>
        </details>
      ))}
    </div>
  );
}
