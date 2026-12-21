import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle } from "@/components/admin/AdminShell";
import { EntityForm, type Field } from "@/components/admin/EntityForm";
import { formatBRL } from "@/lib/money";
import { spDateString } from "@/lib/time";

const fields: Field[] = [
  { name: "code", label: "Código", type: "text", required: true, help: "Ex.: BEMVINDO10" },
  { name: "type", label: "Tipo", type: "select", options: [{ value: "PERCENT", label: "Percentual (%)" }, { value: "FIXED", label: "Valor fixo (centavos)" }, { value: "FREE_SHIPPING", label: "Frete grátis" }] },
  { name: "value", label: "Valor", type: "int", help: "Percentual: 1–100. Valor fixo: em centavos (1000 = R$ 10,00). Frete grátis: 0." },
  { name: "minSubtotalCents", label: "Pedido mínimo", type: "money" },
  { name: "maxUses", label: "Limite total de usos", type: "int", nullable: true },
  { name: "perUserLimit", label: "Limite por cliente", type: "int", nullable: true },
  { name: "startsAt", label: "Início", type: "date" },
  { name: "expiresAt", label: "Validade", type: "date" },
  { name: "description", label: "Descrição interna", type: "text", span: 2 },
  { name: "active", label: "Ativo", type: "bool" },
];

export default async function Coupons() {
  await pageRequireStaff("/admin/cupons", "coupons:write");
  const coupons = await prisma.coupon.findMany({ orderBy: { createdAt: "desc" } });
  const valueLabel = (c: (typeof coupons)[number]) => (c.type === "PERCENT" ? `${c.value}%` : c.type === "FIXED" ? formatBRL(c.value) : "Frete grátis");
  return (
    <div className="max-w-4xl space-y-6">
      <AdminTitle title="Cupons e promoções" />
      <p className="text-sm text-ink-soft">Preços promocionais de produtos são definidos na edição de cada produto. Aqui você cria cupons de desconto.</p>
      <details className="card p-6">
        <summary className="cursor-pointer font-display text-xl font-bold">+ Novo cupom</summary>
        <div className="mt-4"><EntityForm url="/api/admin/coupons" fields={fields} resetOnSuccess initial={{ code: "", type: "PERCENT", value: "10", minSubtotalCents: "", maxUses: "", perUserLimit: "1", startsAt: "", expiresAt: "", description: "", active: true }} /></div>
      </details>
      {coupons.map((c) => (
        <details key={c.id} className="card p-6">
          <summary className="cursor-pointer font-semibold">
            {c.code} — {valueLabel(c)} • usado {c.usedCount}{c.maxUses ? `/${c.maxUses}` : ""} {!c.active && <span className="badge bg-gray-100">Inativo</span>}
          </summary>
          <div className="mt-4">
            <EntityForm
              url={`/api/admin/coupons/${c.id}`}
              method="PUT"
              fields={fields}
              initial={{ code: c.code, type: c.type, value: String(c.value), minSubtotalCents: (c.minSubtotalCents / 100).toFixed(2).replace(".", ","), maxUses: c.maxUses ?? "", perUserLimit: c.perUserLimit ?? "", startsAt: c.startsAt ? spDateString(c.startsAt) : "", expiresAt: c.expiresAt ? spDateString(c.expiresAt) : "", description: c.description ?? "", active: c.active }}
            />
          </div>
        </details>
      ))}
    </div>
  );
}
