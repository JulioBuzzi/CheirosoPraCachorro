import { route, readJson, clientIp } from "@/server/http/api";
import { requireUser, setSessionCookie } from "@/server/auth/current";
import { changePassword } from "@/server/users";
import { enforce } from "@/server/ratelimit";

export const POST = route(async (req) => {
  const user = await requireUser();
  await enforce(`change-pass:${user.id}:${clientIp(req)}`, 5, 900);
  const session = await changePassword(user.id, await readJson(req));
  await setSessionCookie(session.token, session.expiresAt);
  return { ok: true };
});
