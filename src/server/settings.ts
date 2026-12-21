import { z } from "zod";
import { prisma } from "@/lib/db";

/**
 * Configurações da loja editáveis pelo administrador.
 * Valores marcados como DEMONSTRATIVOS devem ser revistos pelo proprietário.
 */
export const settingsSchema = z.object({
  storeName: z.string().min(1).max(80),
  whatsappNumber: z.string().regex(/^\d{12,13}$|^$/, "Use DDI+DDD+número, só dígitos (ex.: 5511999999999)"),
  contactEmail: z.string().max(160),
  storeAddress: z.string().max(300),
  storeHoursText: z.string().max(200),
  instagramUrl: z.string().max(200),
  pickupEnabled: z.boolean(),
  pickupInstructions: z.string().max(300),
  deliveryEnabled: z.boolean(),
  slotIntervalMinutes: z.number().int().min(10).max(120),
  slotCapacity: z.number().int().min(1).max(20),
  minAdvanceHours: z.number().int().min(0).max(168),
  maxAdvanceDays: z.number().int().min(1).max(180),
  cancelMinHours: z.number().int().min(0).max(168),
  orderExpirationMinutes: z.number().int().min(15).max(4320),
  lowStockThreshold: z.number().int().min(0).max(1000),
});

export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS: Settings = {
  storeName: "Cheiroso pra Cachorro",
  whatsappNumber: "",
  contactEmail: "",
  storeAddress: "",
  storeHoursText: "Seg a Sáb, das 9h às 18h (DEMONSTRATIVO)",
  instagramUrl: "",
  pickupEnabled: true,
  pickupInstructions: "Retire na loja em horário comercial apresentando o número do pedido.",
  deliveryEnabled: true,
  slotIntervalMinutes: 30,
  slotCapacity: 1,
  minAdvanceHours: 2,
  maxAdvanceDays: 30,
  cancelMinHours: 12,
  orderExpirationMinutes: 120,
  lowStockThreshold: 5,
};

export async function getSettings(): Promise<Settings> {
  const rows = await prisma.setting.findMany();
  const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS };
  for (const r of rows) {
    if (!(r.key in DEFAULT_SETTINGS)) continue;
    try {
      merged[r.key] = JSON.parse(r.value);
    } catch {
      /* ignora valor corrompido e mantém o padrão */
    }
  }
  const parsed = settingsSchema.safeParse(merged);
  return parsed.success ? parsed.data : DEFAULT_SETTINGS;
}

export async function updateSettings(partial: Partial<Settings>) {
  const current = await getSettings();
  const next = settingsSchema.parse({ ...current, ...partial });
  await prisma.$transaction(
    Object.entries(next).map(([key, value]) =>
      prisma.setting.upsert({
        where: { key },
        create: { key, value: JSON.stringify(value) },
        update: { value: JSON.stringify(value) },
      }),
    ),
  );
  return next;
}
