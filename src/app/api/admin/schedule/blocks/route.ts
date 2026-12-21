import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { createBlock } from "@/server/appointments";

export const POST = route(async (req) => {
  const user = await requirePermission("schedule:write");
  const b = await createBlock(await readJson(req));
  await audit(user.id, "schedule.block", "ScheduleBlock", b.id);
  return { id: b.id };
});
