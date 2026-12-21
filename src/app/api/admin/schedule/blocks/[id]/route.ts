import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { prisma } from "@/lib/db";

export const DELETE = route<{ id: string }>(async (_req, { params }) => {
  const user = await requirePermission("schedule:write");
  const id = idSchema.parse((await params).id);
  await prisma.scheduleBlock.deleteMany({ where: { id } });
  await audit(user.id, "schedule.unblock", "ScheduleBlock", id);
  return { ok: true };
});
