import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle, Table } from "@/components/admin/AdminShell";
import { HoursEditor } from "@/components/admin/HoursEditor";
import { EntityForm } from "@/components/admin/EntityForm";
import { ActionButton } from "@/components/admin/AdminActions";
import { getSettings } from "@/server/settings";
import { formatDateTime } from "@/lib/time";

export default async function Hours() {
  await pageRequireStaff("/admin/horarios", "schedule:write");
  const [hours, blocks, settings] = await Promise.all([
    prisma.businessHour.findMany(),
    prisma.scheduleBlock.findMany({ where: { endsAt: { gte: new Date() } }, orderBy: { startsAt: "asc" } }),
    getSettings(),
  ]);
  return (
    <div className="max-w-4xl space-y-6">
      <AdminTitle title="Horários de atendimento" />
      <section className="card p-6">
        <h2 className="mb-4 font-display text-xl font-bold">Expediente semanal</h2>
        <HoursEditor initial={hours} />
        <p className="mt-4 text-sm text-ink-soft">
          Intervalo entre horários: {settings.slotIntervalMinutes} min • Atendimentos simultâneos: {settings.slotCapacity} • Antecedência mínima: {settings.minAdvanceHours}h • Cancelamento até {settings.cancelMinHours}h antes
          (ajuste em Configurações).
        </p>
      </section>
      <section className="card space-y-4 p-6">
        <h2 className="font-display text-xl font-bold">Bloquear horários (feriados, folgas, almoço)</h2>
        <EntityForm
          url="/api/admin/schedule/blocks"
          resetOnSuccess
          submitLabel="Bloquear"
          fields={[
            { name: "date", label: "Data", type: "date", required: true },
            { name: "reason", label: "Motivo", type: "text" },
            { name: "startTime", label: "Início (HH:MM)", type: "text", placeholder: "09:00" },
            { name: "endTime", label: "Fim (HH:MM)", type: "text", placeholder: "18:00" },
          ]}
          initial={{ date: "", reason: "", startTime: "00:00", endTime: "23:59" }}
        />
        <Table head={["Início", "Fim", "Motivo", ""]} empty={!blocks.length}>
          {blocks.map((b) => (
            <tr key={b.id}>
              <td className="px-4 py-2">{formatDateTime(b.startsAt)}</td>
              <td className="px-4 py-2">{formatDateTime(b.endsAt)}</td>
              <td className="px-4 py-2">{b.reason ?? "—"}</td>
              <td className="px-4 py-2"><ActionButton url={`/api/admin/schedule/blocks/${b.id}`} method="DELETE" label="Remover" className="btn-ghost btn-sm text-red-700" /></td>
            </tr>
          ))}
        </Table>
      </section>
    </div>
  );
}
