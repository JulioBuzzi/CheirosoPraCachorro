import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { adjustStock } from "@/server/catalog";

export const POST = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission("stock:write");
  const id = idSchema.parse((await params).id);
  const body = await readJson(req);
  const p = await adjustStock(id, body, user.id);
  await audit(user.id, "stock.adjust", "Product", id, body as Record<string, unknown>);
  return p;
});
