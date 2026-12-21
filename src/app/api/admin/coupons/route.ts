import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { saveCoupon } from "@/server/coupons";

export const POST = route(async (req) => {
  const user = await requirePermission("coupons:write");
  const c = await saveCoupon(await readJson(req));
  await audit(user.id, "coupon.create", "Coupon", c.id, { code: c.code });
  return { id: c.id };
});
