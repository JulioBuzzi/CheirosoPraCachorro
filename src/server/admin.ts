import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { badRequest, conflict, notFound } from "@/lib/errors";
import { slugify } from "@/lib/slug";
import { imageUrlSchema, requiredText } from "@/lib/validation";
import { serviceSchema } from "./appointments";
import { zoneSchema } from "./shipping";
import { getSettings } from "./settings";
import { destroyAllSessions } from "./auth/session";

export async function saveService(input: unknown, id?: string) {
  const data = serviceSchema.parse(input);
  if (data.imageUrl && !imageUrlSchema.safeParse(data.imageUrl).success) throw badRequest("URL de imagem inválida.");
  const payload = { ...data, slug: data.slug ? slugify(data.slug) : slugify(data.name), imageUrl: data.imageUrl || null };
  try {
    return id ? await prisma.service.update({ where: { id }, data: payload }) : await prisma.service.create({ data: payload });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") throw conflict("Já existe um serviço com este endereço.");
    throw e;
  }
}

export async function saveZone(input: unknown, id?: string) {
  const data = zoneSchema.parse(input);
  return id ? prisma.shippingZone.update({ where: { id }, data }) : prisma.shippingZone.create({ data });
}

export const testimonialSchema = z.object({
  name: requiredText(60, "Nome"),
  petName: z.string().trim().max(40).nullable().optional().transform((v) => v || null),
  text: requiredText(600, "Depoimento"),
  rating: z.number().int().min(1).max(5),
  active: z.boolean(),
  isDemo: z.boolean().default(false),
});

export async function saveTestimonial(input: unknown, id?: string) {
  const data = testimonialSchema.parse(input);
  return id ? prisma.testimonial.update({ where: { id }, data }) : prisma.testimonial.create({ data });
}

export const staffUpdateSchema = z.object({
  role: z.enum(["CUSTOMER", "STAFF", "ADMIN"]).optional(),
  active: z.boolean().optional(),
});

/** Atualiza função/estado de um usuário. Impede que o último administrador seja removido. */
export async function updateUserAccess(targetId: string, input: unknown, actorId: string) {
  const data = staffUpdateSchema.parse(input);
  const target = await prisma.user.findUnique({ where: { id: targetId } });
  if (!target) throw notFound("Usuário não encontrado.");
  const losingAdmin = target.role === "ADMIN" && ((data.role && data.role !== "ADMIN") || data.active === false);
  if (losingAdmin) {
    const admins = await prisma.user.count({ where: { role: "ADMIN", active: true } });
    if (admins <= 1) throw badRequest("É preciso manter pelo menos um administrador ativo.");
    if (targetId === actorId) throw badRequest("Você não pode remover o seu próprio acesso de administrador.");
  }
  const updated = await prisma.user.update({ where: { id: targetId }, data, select: { id: true, role: true, active: true } });
  if (data.active === false || (data.role && data.role !== target.role)) await destroyAllSessions(targetId);
  return updated;
}

export async function dashboardStats() {
  const settings = await getSettings();
  const now = new Date();
  const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
  const paidStatuses = ["PAID", "PREPARING", "READY_FOR_PICKUP", "SHIPPED", "DELIVERED"] as const;
  const [revenueMonth, revenueAll, ordersMonth, pendingOrders, appointmentsUpcoming, lowStock, recentSales, topProducts] = await Promise.all([
    prisma.order.aggregate({ _sum: { totalCents: true }, where: { status: { in: [...paidStatuses] }, paidAt: { gte: monthStart } } }),
    prisma.order.aggregate({ _sum: { totalCents: true }, _count: true, where: { status: { in: [...paidStatuses] } } }),
    prisma.order.count({ where: { createdAt: { gte: monthStart } } }),
    prisma.order.count({ where: { status: { in: ["PAID", "PREPARING"] } } }),
    prisma.appointment.count({ where: { status: { in: ["REQUESTED", "CONFIRMED"] }, startsAt: { gte: now } } }),
    prisma.product.findMany({
      where: { active: true, stock: { lte: settings.lowStockThreshold } },
      orderBy: { stock: "asc" },
      take: 10,
      select: { id: true, name: true, sku: true, stock: true },
    }),
    prisma.order.findMany({
      where: { status: { in: [...paidStatuses] } },
      orderBy: { paidAt: "desc" },
      take: 8,
      select: { id: true, number: true, customerName: true, totalCents: true, paidAt: true, status: true },
    }),
    prisma.orderItem.groupBy({
      by: ["productId", "name"],
      where: { order: { status: { in: [...paidStatuses] } } },
      _sum: { quantity: true, totalCents: true },
      orderBy: { _sum: { quantity: "desc" } },
      take: 5,
    }),
  ]);
  return {
    revenueMonthCents: revenueMonth._sum.totalCents ?? 0,
    revenueAllCents: revenueAll._sum.totalCents ?? 0,
    paidOrders: revenueAll._count,
    ordersMonth,
    pendingOrders,
    appointmentsUpcoming,
    lowStock,
    recentSales,
    topProducts,
    lowStockThreshold: settings.lowStockThreshold,
  };
}
