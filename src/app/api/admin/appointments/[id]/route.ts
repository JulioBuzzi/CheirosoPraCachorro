import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { adminUpdateAppointment } from "@/server/appointments";

export const PATCH = route<{ id: string }>(async (req, { params }) => {
  const user = await requirePermission("appointments:write");
  const a = await adminUpdateAppointment(idSchema.parse((await params).id), await readJson(req), user.id);
  return { status: a.status };
});
