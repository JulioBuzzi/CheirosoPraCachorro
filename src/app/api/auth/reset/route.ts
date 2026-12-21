import { route, readJson, clientIp } from "@/server/http/api";
import { resetPassword } from "@/server/users";
import { enforce } from "@/server/ratelimit";

export const POST = route(async (req) => {
  await enforce(`reset-confirm:${clientIp(req)}`, 10, 900);
  await resetPassword(await readJson(req));
  return { ok: true };
});
