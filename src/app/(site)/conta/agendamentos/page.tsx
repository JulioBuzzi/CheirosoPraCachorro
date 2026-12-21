import type { Metadata } from "next";
import Link from "next/link";
import { pageRequireUser } from "@/server/auth/current";
import { listOwnAppointments, SPECIES } from "@/server/appointments";
import { getSettings } from "@/server/settings";
import { AccountShell } from "@/components/account/AccountNav";
import { ConfirmAction } from "@/components/account/AccountActions";
import { WhatsAppLink } from "@/components/whatsapp";
import { APPT_STATUS } from "@/lib/labels";
import { formatDateTime } from "@/lib/time";
import { formatBRL } from "@/lib/money";

export const metadata: Metadata = { title: "Meus agendamentos", robots: { index: false } };

export default async function AppointmentsPage() {
  const user = await pageRequireUser("/conta/agendamentos");
  const [appts, settings] = await Promise.all([listOwnAppointments(user.id), getSettings()]);
  const now = Date.now();
  return (
    <AccountShell active="agendamentos" title="Meus agendamentos">
      <p className="mb-4 text-sm text-ink-soft">Cancelamentos pelo site até {settings.cancelMinHours}h antes do horário.</p>
      {appts.length === 0 ? (
        <div className="card p-10 text-center">
          <p className="text-5xl" aria-hidden="true">🛁</p>
          <p className="mt-3 font-display text-xl font-bold">Nenhum agendamento ainda</p>
          <Link href="/agendar" className="btn-primary mt-5">Agendar agora</Link>
        </div>
      ) : (
        <ul className="space-y-3">
          {appts.map((a) => {
            const canCancel = (a.status === "REQUESTED" || a.status === "CONFIRMED") && a.startsAt.getTime() - now >= settings.cancelMinHours * 3600_000;
            return (
              <li key={a.id} className="card flex flex-wrap items-center justify-between gap-4 p-5">
                <div>
                  <p className="font-display text-lg font-bold">{a.service.name} — {a.petName}</p>
                  <p className="text-sm text-ink-soft">
                    {formatDateTime(a.startsAt)} • {SPECIES[a.species]} • a partir de {formatBRL(a.priceCents)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className={`badge ${APPT_STATUS[a.status].color}`}>{APPT_STATUS[a.status].label}</span>
                  {canCancel && (
                    <ConfirmAction url={`/api/appointments/${a.id}/cancel`} label="Cancelar" confirmText="Deseja cancelar este agendamento?" success="Agendamento cancelado." />
                  )}
                  {(a.status === "REQUESTED" || a.status === "CONFIRMED") && (
                    <WhatsAppLink number={settings.whatsappNumber} message={`Olá! Quero falar sobre o agendamento de ${a.service.name} do(a) ${a.petName} em ${formatDateTime(a.startsAt)}.`}>
                      WhatsApp
                    </WhatsAppLink>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </AccountShell>
  );
}
