import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { pageRequireUser } from "@/server/auth/current";
import { BookingForm } from "@/components/booking/BookingForm";
import { getSettings } from "@/server/settings";
import { spDateString } from "@/lib/time";

export const metadata: Metadata = {
  title: "Agendar banho e tosa",
  description: "Agende online o banho e a tosa do seu pet no Cheiroso pra Cachorro.",
  alternates: { canonical: "/agendar" },
};

export default async function BookingPage({ searchParams }: { searchParams: Promise<{ servico?: string }> }) {
  const sp = await searchParams;
  const session = await pageRequireUser(`/agendar${sp.servico ? `?servico=${encodeURIComponent(sp.servico)}` : ""}`);
  const [services, user, settings] = await Promise.all([
    prisma.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { id: true, name: true, priceCents: true, durationMinutes: true, sizes: true } }),
    prisma.user.findUniqueOrThrow({ where: { id: session.id }, select: { name: true, phone: true } }),
    getSettings(),
  ]);
  const now = new Date();
  return (
    <div className="container-page py-10">
      <h1 className="section-title">Agendar atendimento</h1>
      <p className="mb-8 mt-2 text-ink-soft">Escolha o serviço, o dia e um horário livre. Leva menos de um minuto!</p>
      {services.length === 0 ? (
        <p className="card p-8 text-center text-ink-soft">Nenhum serviço disponível para agendamento no momento.</p>
      ) : (
        <BookingForm
          services={services}
          initialServiceId={sp.servico}
          profile={{ name: user.name, phone: user.phone ?? "" }}
          minDate={spDateString(now)}
          maxDate={spDateString(new Date(now.getTime() + settings.maxAdvanceDays * 86400_000))}
        />
      )}
    </div>
  );
}
