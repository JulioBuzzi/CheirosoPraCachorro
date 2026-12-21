import Link from "next/link";
import type { PetSize } from "@prisma/client";
import { formatBRL } from "@/lib/money";
import { PET_SIZES } from "@/server/appointments";
import { PetImage } from "./PetImage";
import { CalendarIcon, ClockIcon } from "./icons";

export type ServiceCardData = {
  id: string;
  name: string;
  slug: string;
  description: string;
  imageUrl: string | null;
  priceCents: number;
  priceNote: string | null;
  durationMinutes: number;
  sizes: PetSize[];
};

export function ServiceCard({ service, detailed = false }: { service: ServiceCardData; detailed?: boolean }) {
  return (
    <article className="card group flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-pink">
      <div className="relative aspect-[4/3] overflow-hidden bg-brand-50">
        <PetImage src={service.imageUrl} alt={`Ilustração do serviço ${service.name}`} className="transition-transform duration-500 group-hover:scale-105" />
      </div>
      <div className="flex flex-1 flex-col gap-3 p-5">
        <h3 className="font-display text-xl font-bold">{service.name}</h3>
        <p className={`text-ink-soft ${detailed ? "" : "line-clamp-3"}`}>{service.description}</p>
        <div className="flex flex-wrap gap-2 text-sm">
          <span className="badge bg-brand-50 text-brand-700">
            <ClockIcon className="h-4 w-4" /> ~{service.durationMinutes} min
          </span>
          {detailed &&
            service.sizes.map((s) => (
              <span key={s} className="badge bg-pink-50 text-ink">
                {PET_SIZES[s].split(" (")[0]}
              </span>
            ))}
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 pt-2">
          <div>
            <span className="text-xs text-ink-soft">{service.priceNote ?? "a partir de"}</span>
            <p className="font-display text-2xl font-bold">{formatBRL(service.priceCents)}</p>
          </div>
          <Link href={`/agendar?servico=${service.id}`} className="btn-primary btn-sm">
            <CalendarIcon className="h-4 w-4" /> Agendar
          </Link>
        </div>
      </div>
    </article>
  );
}
