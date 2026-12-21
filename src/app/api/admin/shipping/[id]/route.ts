import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { saveZone } from "@/server/admin";
import { prisma } from "@/lib/db";

export const PUT = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission("shipping:write");
  const id = idSchema.parse((await params).id);
  await saveZone(await readJson(req), id);
  await audit(user.id, "shipping.update", "ShippingZone", id);
  return { id };
});

export const DELETE = route<{ id: string }>(async (_req, { params }) => {
  const user = await requirePermission("shipping:write");
  const id = idSchema.parse((await params).id);
  const used = await prisma.order.count({ where: { shippingZoneId: id } });
  if (used) await prisma.shippingZone.update({ where: { id }, data: { active: false } });
  else await prisma.shippingZone.delete({ where: { id } });
  await audit(user.id, "shipping.delete", "ShippingZone", id);
  return { ok: true };
});
