import { route, clientIp } from "@/server/http/api";
import { getAvailability } from "@/server/appointments";
import { enforce } from "@/server/ratelimit";
import { dateSchema, idSchema } from "@/lib/validation";

export const GET = route(async (req) => {
  await enforce(`availability:${clientIp(req)}`, 120, 60);
  const sp = req.nextUrl.searchParams;
  return getAvailability(idSchema.parse(sp.get("serviceId")), dateSchema.parse(sp.get("date")));
});
