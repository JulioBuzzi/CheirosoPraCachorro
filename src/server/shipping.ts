import { z } from "zod";
import { prisma, type Tx } from "@/lib/db";
import { badRequest } from "@/lib/errors";
import { cepSchema, centsSchema, optionalText, requiredText } from "@/lib/validation";
import { getSettings } from "./settings";

export type ShippingQuote = {
  method: "PICKUP" | "DELIVERY";
  priceCents: number;
  zoneId: string | null;
  label: string;
  estimatedDays: string | null;
};

/**
 * Cálculo de frete por faixa de CEP cadastrada pelo administrador.
 * Nenhum preço de frete é inventado: sem faixa cadastrada, a entrega fica indisponível.
 * Ponto de extensão: para integrar uma transportadora/Melhor Envio, implemente
 * outro provedor aqui usando peso e dimensões dos produtos.
 */
export async function quoteShipping(
  method: "PICKUP" | "DELIVERY",
  cep: string | null | undefined,
  subtotalCents: number,
  tx: Tx = prisma,
): Promise<ShippingQuote> {
  const settings = await getSettings();
  if (method === "PICKUP") {
    if (!settings.pickupEnabled) throw badRequest("Retirada na loja indisponível no momento.");
    return { method, priceCents: 0, zoneId: null, label: "Retirada na loja", estimatedDays: null };
  }
  if (!settings.deliveryEnabled) throw badRequest("Entrega indisponível no momento.");
  const parsed = cepSchema.safeParse(cep ?? "");
  if (!parsed.success) throw badRequest("Informe um CEP válido para calcular a entrega.");
  const zone = await tx.shippingZone.findFirst({
    where: { active: true, cepStart: { lte: parsed.data }, cepEnd: { gte: parsed.data } },
    orderBy: { priceCents: "asc" },
  });
  if (!zone) throw badRequest("Ainda não entregamos neste CEP. Escolha retirada na loja ou fale com a gente no WhatsApp.", "NO_ZONE");
  const free = zone.freeAboveCents != null && subtotalCents >= zone.freeAboveCents;
  return {
    method,
    priceCents: free ? 0 : zone.priceCents,
    zoneId: zone.id,
    label: `Entrega — ${zone.name}`,
    estimatedDays: zone.estimatedDays,
  };
}

export const zoneSchema = z
  .object({
    name: requiredText(80, "Nome"),
    cepStart: cepSchema,
    cepEnd: cepSchema,
    priceCents: centsSchema,
    freeAboveCents: z.union([centsSchema, z.null()]).optional().transform((v) => v ?? null),
    estimatedDays: optionalText(60),
    active: z.boolean(),
  })
  .refine((z) => z.cepStart <= z.cepEnd, { message: "CEP inicial deve ser menor ou igual ao final", path: ["cepEnd"] });
