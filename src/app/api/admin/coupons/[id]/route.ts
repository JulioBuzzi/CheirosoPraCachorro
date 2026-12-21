import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { saveCoupon } from "@/server/coupons";

export const PUT = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission("coupons:write");
  const id = idSchema.parse((await params).id);
  await saveCoupon(await readJson(req), id);
  await audit(user.id, "coupon.update", "Coupon", id);
  return { id };
});
