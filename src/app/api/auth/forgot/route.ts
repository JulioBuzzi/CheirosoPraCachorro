import { route, readJson, clientIp } from "@/server/http/api";
import { requestPasswordReset } from "@/server/users";

export const POST = route(async (req) => {
  await requestPasswordReset(await readJson(req), clientIp(req));
  return { ok: true, message: "Se houver uma conta com este e-mail, enviaremos um link de redefinição." };
});
