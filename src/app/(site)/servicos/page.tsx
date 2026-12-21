import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/db";
import { ServiceCard } from "@/components/ServiceCard";
import { getSettings } from "@/server/settings";
import { WhatsAppLink } from "@/components/whatsapp";

export const metadata: Metadata = {
  title: "Banho e tosa",
  description: "Banho, tosa completa, tosa higiênica, hidratação, corte de unhas e limpeza de ouvidos com hora marcada.",
  alternates: { canonical: "/servicos" },
};

export default async function ServicesPage() {
  const [services, settings] = await Promise.all([
    prisma.service.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" } }),
    getSettings(),
  ]);
  return (
    <div>
      <section className="paw-bg bg-gradient-to-br from-brand-50 to-pink-50 py-14">
        <div className="container-page max-w-3xl text-center">
          <h1 className="text-4xl font-bold md:text-5xl">Banho & Tosa com carinho</h1>
          <p className="mt-4 text-lg text-ink-soft">
            Cada pet é atendido com calma, produtos adequados ao tipo de pelo e muito chamego. Escolha o serviço e agende online.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <Link href="/agendar" className="btn-primary">Agendar atendimento</Link>
            <WhatsAppLink number={settings.whatsappNumber} message="Olá! Gostaria de saber mais sobre os serviços de banho e tosa.">
              Tirar dúvidas
            </WhatsAppLink>
          </div>
        </div>
      </section>
      <section className="container-page py-14">
        {services.length ? (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {services.map((s) => (
              <ServiceCard key={s.id} service={s} detailed />
            ))}
          </div>
        ) : (
          <p className="card p-8 text-center text-ink-soft">Nenhum serviço disponível no momento.</p>
        )}
        <p className="mt-8 text-center text-sm text-ink-soft">
          Valores e duração podem variar conforme porte, pelagem e comportamento do pet. O valor final é confirmado no atendimento.
        </p>
      </section>
    </div>
  );
}
