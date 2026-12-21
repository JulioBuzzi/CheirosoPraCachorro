import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { adminUpdateOrder } from "@/server/orders";

export const PATCH = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission("orders:write");
  const id = idSchema.parse((await params).id);
  const o = await adminUpdateOrder(id, await readJson(req), user.id);
  return { status: o.status };
});
