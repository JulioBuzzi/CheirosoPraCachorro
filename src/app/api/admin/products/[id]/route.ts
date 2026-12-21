import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { saveProduct } from "@/server/catalog";
import { can } from "@/server/auth/permissions";
import { prisma } from "@/lib/db";

export const PUT = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission("products:write");
  const id = idSchema.parse((await params).id);
  const canEditPrices = can(user.role, "prices:write");
  const before = await prisma.product.findUnique({ where: { id }, select: { priceCents: true, promoPriceCents: true } });
  const p = await saveProduct(await readJson(req), { id, userId: user.id, canEditPrices });
  await audit(user.id, "product.update", "Product", id, { before, after: { priceCents: p!.priceCents, promoPriceCents: p!.promoPriceCents } });
  return { id };
});
