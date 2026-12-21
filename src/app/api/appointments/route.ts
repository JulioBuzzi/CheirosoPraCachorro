import { route, readJson } from "@/server/http/api";
import { requireUser } from "@/server/auth/current";
import { createAppointment } from "@/server/appointments";
import { enforce } from "@/server/ratelimit";

export const POST = route(async (req) => {
  const user = await requireUser();
  await enforce(`appointment:${user.id}`, 10, 3600);
  const appt = await createAppointment(user.id, await readJson(req));
  return { id: appt.id, startsAt: appt.startsAt, service: appt.service.name };
});
