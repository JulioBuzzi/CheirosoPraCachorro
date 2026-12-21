import type { AppointmentStatus, Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { pageRequireStaff } from "@/server/auth/current";
import { AdminTitle, Table } from "@/components/admin/AdminShell";
import { ActionButton } from "@/components/admin/AdminActions";
import { WhatsAppLink } from "@/components/whatsapp";
import { appointmentTransitions, PET_SIZES, SPECIES } from "@/server/appointments";
import { APPT_STATUS } from "@/lib/labels";
import { formatDateTime, spDateTime, spDateString } from "@/lib/time";
import { can } from "@/server/auth/permissions";

export default async function AdminAppointments({ searchParams }: { searchParams: Promise<{ data?: string; status?: string }> }) {
  const user = await pageRequireStaff("/admin/agendamentos", "appointments:view");
  const sp = await searchParams;
  const where: Prisma.AppointmentWhereInput = {};
  const date = sp.data && /^\d{4}-\d{2}-\d{2}$/.test(sp.data) ? sp.data : null;
  if (date) {
    const start = spDateTime(date, "00:00");
    where.startsAt = { gte: start, lt: new Date(start.getTime() + 86400_000) };
  } else where.startsAt = { gte: spDateTime(spDateString(new Date()), "00:00") };
  if (sp.status && sp.status in APPT_STATUS) where.status = sp.status as AppointmentStatus;
  const appts = await prisma.appointment.findMany({ where, orderBy: { startsAt: "asc" }, include: { service: true }, take: 300 });
  const canWrite = can(user.role, "appointments:write");
  return (
    <div>
      <AdminTitle title="Agendamentos" />
      <form className="mb-4 flex flex-wrap gap-2">
        <input type="date" name="data" defaultValue={date ?? ""} className="input max-w-48" aria-label="Data" />
        <select name="status" defaultValue={sp.status ?? ""} className="input max-w-48" aria-label="Status">
          <option value="">Todos</option>
          {Object.entries(APPT_STATUS).map(([k, v]) => <option key={k} value={k}>{v.label}</option>)}
        </select>
        <button className="btn-secondary btn-sm">Filtrar</button>
      </form>
      <p className="mb-3 text-sm text-ink-soft">{date ? `Agendamentos de ${date.split("-").reverse().join("/")}` : "Próximos agendamentos"}</p>
      <Table head={["Quando", "Serviço", "Pet", "Tutor", "Status", "Ações"]} empty={!appts.length}>
        {appts.map((a) => (
          <tr key={a.id} className="align-top">
            <td className="px-4 py-3 font-semibold">{formatDateTime(a.startsAt)}</td>
            <td className="px-4 py-3">{a.service.name}</td>
            <td className="px-4 py-3">{a.petName}<br /><span className="text-xs text-ink-soft">{SPECIES[a.species]} • {PET_SIZES[a.petSize].split(" (")[0]}</span>{a.notes && <p className="mt-1 max-w-56 text-xs">📝 {a.notes}</p>}</td>
            <td className="px-4 py-3">{a.customerName}<br /><span className="text-xs text-ink-soft">{a.phone}</span></td>
            <td className="px-4 py-3"><span className={`badge ${APPT_STATUS[a.status].color}`}>{APPT_STATUS[a.status].label}</span></td>
            <td className="px-4 py-3">
              <div className="flex flex-wrap gap-1">
                {canWrite && appointmentTransitions(a.status).map((s) => (
                  <ActionButton key={s} url={`/api/admin/appointments/${a.id}`} body={{ status: s }} label={APPT_STATUS[s].label} confirm={s === "CANCELLED" ? "Cancelar este agendamento?" : undefined} className={s === "CANCELLED" ? "btn-ghost btn-sm text-red-700" : "btn-secondary btn-sm"} />
                ))}
                <WhatsAppLink number={a.phone.length <= 11 ? `55${a.phone}` : a.phone} message={`Olá, ${a.customerName.split(" ")[0]}! Aqui é do Cheiroso pra Cachorro sobre o agendamento de ${a.service.name} do(a) ${a.petName} em ${formatDateTime(a.startsAt)}.`} className="btn-ghost btn-sm">
                  WhatsApp
                </WhatsAppLink>
              </div>
            </td>
          </tr>
        ))}
      </Table>
    </div>
  );
}
