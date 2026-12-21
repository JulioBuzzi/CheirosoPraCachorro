import { route } from "@/server/http/api";
import { requireUser } from "@/server/auth/current";
import { cancelOwnAppointment } from "@/server/appointments";
import { idSchema } from "@/lib/validation";

export const POST = route<{ id: string }>(async (_req, { params }) => {
  const user = await requireUser();
  await cancelOwnAppointment(user.id, idSchema.parse((await params).id));
  return { ok: true };
});
