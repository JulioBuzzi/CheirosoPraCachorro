import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { saveProduct } from "@/server/catalog";
import { can } from "@/server/auth/permissions";

export const POST = route(async (req) => {
  const user = await requirePermission("products:write");
  const p = await saveProduct(await readJson(req), { userId: user.id, canEditPrices: true });
  await audit(user.id, "product.create", "Product", p!.id, { name: p!.name, priceEditedBy: can(user.role, "prices:write") ? "admin" : "staff" });
  return { id: p!.id };
});
