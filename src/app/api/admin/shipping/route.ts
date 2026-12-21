import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { saveZone } from "@/server/admin";

export const POST = route(async (req) => {
  const user = await requirePermission("shipping:write");
  const z = await saveZone(await readJson(req));
  await audit(user.id, "shipping.create", "ShippingZone", z.id);
  return { id: z.id };
});
