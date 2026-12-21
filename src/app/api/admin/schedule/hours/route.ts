import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { saveBusinessHours } from "@/server/appointments";

export const PUT = route(async (req) => {
  const user = await requirePermission("schedule:write");
  await saveBusinessHours(await readJson(req));
  await audit(user.id, "schedule.hours", "BusinessHour", null);
  return { ok: true };
});
