import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle } from "@/components/admin/AdminShell";
import { EntityForm, type Field } from "@/components/admin/EntityForm";
import { getSettings } from "@/server/settings";

const fields: Field[] = [
  { name: "storeName", label: "Nome da loja", type: "text", required: true },
  { name: "whatsappNumber", label: "WhatsApp (DDI+DDD+número)", type: "text", help: "Somente dígitos, ex.: 5511999999999. Vazio = botão oculto." },
  { name: "contactEmail", label: "E-mail de contato", type: "text" },
  { name: "instagramUrl", label: "Instagram (URL)", type: "text" },
  { name: "storeAddress", label: "Endereço da loja", type: "text", span: 2 },
  { name: "storeHoursText", label: "Horário exibido no rodapé", type: "text", span: 2 },
  { name: "pickupEnabled", label: "Permitir retirada na loja", type: "bool" },
  { name: "deliveryEnabled", label: "Permitir entrega (por faixa de CEP)", type: "bool" },
  { name: "pickupInstructions", label: "Instruções de retirada", type: "textarea" },
  { name: "slotIntervalMinutes", label: "Intervalo entre horários (min)", type: "int" },
  { name: "slotCapacity", label: "Atendimentos simultâneos", type: "int", help: "Quantos pets podem ser atendidos ao mesmo tempo" },
  { name: "minAdvanceHours", label: "Antecedência mínima para agendar (h)", type: "int" },
  { name: "maxAdvanceDays", label: "Agendar com até (dias)", type: "int" },
  { name: "cancelMinHours", label: "Cliente cancela até (h antes)", type: "int" },
  { name: "orderExpirationMinutes", label: "Prazo para pagar o pedido (min)", type: "int", help: "Após o prazo, o estoque reservado é liberado" },
  { name: "lowStockThreshold", label: "Alerta de estoque baixo (unidades)", type: "int" },
];

export default async function SettingsPage() {
  await pageRequireStaff("/admin/configuracoes", "settings:write");
  const s = await getSettings();
  const initial = Object.fromEntries(Object.entries(s).map(([k, v]) => [k, typeof v === "number" ? String(v) : v]));
  return (
    <div className="max-w-4xl">
      <AdminTitle title="Configurações" />
      <div className="card p-6">
        <EntityForm url="/api/admin/settings" method="PUT" fields={fields} initial={initial} />
      </div>
    </div>
  );
}
