import { z } from "zod";
import type { AppointmentStatus, PetSize } from "@prisma/client";
import { prisma, type Tx } from "@/lib/db";
import { badRequest, conflict, notFound } from "@/lib/errors";
import { dateSchema, idSchema, optionalText, phoneSchema, requiredText, timeSchema } from "@/lib/validation";
import { minutesOf, spDateString, spDateTime, timeOf, weekdayOf } from "@/lib/time";
import { getSettings, type Settings } from "./settings";
import { audit } from "./audit";

export const PET_SIZES: Record<PetSize, string> = {
  MINI: "Mini (até 4 kg)",
  PEQUENO: "Pequeno (4 a 10 kg)",
  MEDIO: "Médio (10 a 25 kg)",
  GRANDE: "Grande (25 a 45 kg)",
  GIGANTE: "Gigante (acima de 45 kg)",
};

export const SPECIES = { CACHORRO: "Cachorro", GATO: "Gato", OUTRO: "Outro" } as const;

export const APPOINTMENT_STATUS: Record<AppointmentStatus, string> = {
  REQUESTED: "Solicitado",
  CONFIRMED: "Confirmado",
  COMPLETED: "Concluído",
  CANCELLED: "Cancelado",
};

const ACTIVE_STATUSES: AppointmentStatus[] = ["REQUESTED", "CONFIRMED"];

type Slot = { time: string; available: boolean };

/** Calcula os horários de um dia para um serviço, considerando expediente, bloqueios, antecedência e capacidade. */
export async function getAvailability(serviceId: string, date: string, now = new Date(), tx: Tx = prisma): Promise<{ slots: Slot[]; reason?: string }> {
  dateSchema.parse(date);
  const settings = await getSettings();
  const service = await tx.service.findFirst({ where: { id: serviceId, active: true } });
  if (!service) throw notFound("Serviço não encontrado.");
  const dayCheck = checkDay(date, now, settings);
  if (dayCheck) return { slots: [], reason: dayCheck };
  const hours = await tx.businessHour.findUnique({ where: { weekday: weekdayOf(date) } });
  if (!hours || !hours.active) return { slots: [], reason: "Não atendemos neste dia." };

  const dayStart = spDateTime(date, "00:00");
  const dayEnd = new Date(dayStart.getTime() + 24 * 3600_000);
  const [appointments, blocks] = await Promise.all([
    tx.appointment.findMany({
      where: { status: { in: ACTIVE_STATUSES }, startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } },
      select: { startsAt: true, endsAt: true },
    }),
    tx.scheduleBlock.findMany({ where: { startsAt: { lt: dayEnd }, endsAt: { gt: dayStart } } }),
  ]);

  const open = minutesOf(hours.openTime);
  const close = minutesOf(hours.closeTime);
  const minStart = now.getTime() + settings.minAdvanceHours * 3600_000;
  const slots: Slot[] = [];
  for (let m = open; m + service.durationMinutes <= close; m += settings.slotIntervalMinutes) {
    const start = spDateTime(date, timeOf(m));
    const end = new Date(start.getTime() + service.durationMinutes * 60_000);
    const overlapping = appointments.filter((a) => a.startsAt < end && a.endsAt > start).length;
    const blocked = blocks.some((b) => b.startsAt < end && b.endsAt > start);
    slots.push({ time: timeOf(m), available: start.getTime() >= minStart && !blocked && overlapping < settings.slotCapacity });
  }
  return { slots };
}

function checkDay(date: string, now: Date, settings: Settings): string | null {
  const today = spDateString(now);
  if (date < today) return "Escolha uma data futura.";
  const max = spDateString(new Date(now.getTime() + settings.maxAdvanceDays * 86400_000));
  if (date > max) return `Agendamentos com até ${settings.maxAdvanceDays} dias de antecedência.`;
  return null;
}

export const appointmentSchema = z.object({
  serviceId: idSchema,
  customerName: requiredText(100, "Nome"),
  phone: phoneSchema,
  petName: requiredText(60, "Nome do pet"),
  species: z.enum(["CACHORRO", "GATO", "OUTRO"]),
  petSize: z.enum(["MINI", "PEQUENO", "MEDIO", "GRANDE", "GIGANTE"]),
  date: dateSchema,
  time: timeSchema,
  notes: optionalText(500),
});

/**
 * Cria um agendamento com validação de disponibilidade no servidor.
 * Um advisory lock do PostgreSQL por dia serializa requisições simultâneas,
 * impedindo que duas pessoas reservem a mesma vaga ao mesmo tempo.
 */
export async function createAppointment(userId: string, input: unknown, now = new Date()) {
  const data = appointmentSchema.parse(input);
  const service = await prisma.service.findFirst({ where: { id: data.serviceId, active: true } });
  if (!service) throw notFound("Serviço não encontrado.");
  if (service.sizes.length && !service.sizes.includes(data.petSize)) {
    throw badRequest("Este serviço não atende o porte selecionado.");
  }
  const startsAt = spDateTime(data.date, data.time);
  const endsAt = new Date(startsAt.getTime() + service.durationMinutes * 60_000);

  return prisma.$transaction(
    async (tx) => {
      await tx.$executeRaw`SELECT pg_advisory_xact_lock(hashtext(${`appointments:${data.date}`}))`;
      const { slots, reason } = await getAvailability(service.id, data.date, now, tx);
      if (reason) throw badRequest(reason);
      const slot = slots.find((s) => s.time === data.time);
      if (!slot) throw badRequest("Horário fora do expediente.");

      const duplicate = await tx.appointment.findFirst({
        where: {
          userId,
          status: { in: ACTIVE_STATUSES },
          petName: { equals: data.petName, mode: "insensitive" },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
        },
      });
      if (duplicate) throw conflict("Você já tem um agendamento para este pet neste horário.", "DUPLICATE");
      if (!slot.available) throw conflict("Este horário acabou de ser reservado. Escolha outro, por favor.", "SLOT_TAKEN");

      return tx.appointment.create({
        data: {
          userId,
          serviceId: service.id,
          customerName: data.customerName,
          phone: data.phone,
          petName: data.petName,
          species: data.species,
          petSize: data.petSize,
          startsAt,
          endsAt,
          priceCents: service.priceCents,
          notes: data.notes,
        },
        include: { service: { select: { name: true } } },
      });
    },
    { timeout: 15_000 },
  );
}

export async function cancelOwnAppointment(userId: string, id: string, now = new Date()) {
  const appt = await prisma.appointment.findFirst({ where: { id, userId } });
  if (!appt) throw notFound("Agendamento não encontrado.");
  if (!ACTIVE_STATUSES.includes(appt.status)) throw badRequest("Este agendamento não pode ser cancelado.");
  const { cancelMinHours } = await getSettings();
  if (appt.startsAt.getTime() - now.getTime() < cancelMinHours * 3600_000) {
    throw badRequest(`Cancelamentos pelo site só até ${cancelMinHours}h antes do horário. Fale com a gente pelo WhatsApp.`);
  }
  return prisma.appointment.update({ where: { id }, data: { status: "CANCELLED", cancelledAt: now, cancelReason: "Cancelado pelo cliente" } });
}

export function listOwnAppointments(userId: string) {
  return prisma.appointment.findMany({ where: { userId }, orderBy: { startsAt: "desc" }, include: { service: { select: { name: true } } } });
}

const APPT_TRANSITIONS: Record<AppointmentStatus, AppointmentStatus[]> = {
  REQUESTED: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["COMPLETED", "CANCELLED"],
  COMPLETED: [],
  CANCELLED: [],
};

export async function adminUpdateAppointment(id: string, input: unknown, userId: string) {
  const data = z.object({ status: z.enum(["REQUESTED", "CONFIRMED", "COMPLETED", "CANCELLED"]), cancelReason: optionalText(200) }).parse(input);
  const appt = await prisma.appointment.findUnique({ where: { id } });
  if (!appt) throw notFound("Agendamento não encontrado.");
  if (!APPT_TRANSITIONS[appt.status].includes(data.status)) throw badRequest("Mudança de status não permitida.");
  const updated = await prisma.appointment.update({
    where: { id },
    data: {
      status: data.status,
      ...(data.status === "CANCELLED" ? { cancelledAt: new Date(), cancelReason: data.cancelReason ?? "Cancelado pela loja" } : {}),
    },
  });
  await audit(userId, "appointment.update", "Appointment", id, { from: appt.status, to: data.status });
  return updated;
}

export const appointmentTransitions = (s: AppointmentStatus) => APPT_TRANSITIONS[s];

export const businessHoursSchema = z.array(
  z
    .object({ weekday: z.number().int().min(0).max(6), openTime: timeSchema, closeTime: timeSchema, active: z.boolean() })
    .refine((h) => minutesOf(h.openTime) < minutesOf(h.closeTime), { message: "Abertura deve ser antes do fechamento" }),
).max(7);

export async function saveBusinessHours(input: unknown) {
  const rows = businessHoursSchema.parse(input);
  await prisma.$transaction(
    rows.map((r) => prisma.businessHour.upsert({ where: { weekday: r.weekday }, create: r, update: r })),
  );
}

export const blockSchema = z
  .object({ date: dateSchema, startTime: timeSchema, endTime: timeSchema, reason: optionalText(120) })
  .refine((b) => minutesOf(b.startTime) < minutesOf(b.endTime), { message: "Início deve ser antes do fim", path: ["endTime"] });

export async function createBlock(input: unknown) {
  const b = blockSchema.parse(input);
  return prisma.scheduleBlock.create({
    data: { startsAt: spDateTime(b.date, b.startTime), endsAt: spDateTime(b.date, b.endTime), reason: b.reason },
  });
}

export const serviceSchema = z.object({
  name: requiredText(80, "Nome"),
  slug: z.string().optional(),
  description: requiredText(2000, "Descrição"),
  imageUrl: z.string().max(500).nullable().optional(),
  priceCents: z.number().int().min(0).max(10_000_000),
  priceNote: optionalText(80),
  durationMinutes: z.number().int().min(5).max(600),
  sizes: z.array(z.enum(["MINI", "PEQUENO", "MEDIO", "GRANDE", "GIGANTE"])).min(1, "Selecione ao menos um porte"),
  active: z.boolean(),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});
