import { cookies } from "next/headers";
import { route } from "@/server/http/api";
import { destroySession, SESSION_COOKIE } from "@/server/auth/session";
import { clearSessionCookie } from "@/server/auth/current";

export const POST = route(async () => {
  const store = await cookies();
  await destroySession(store.get(SESSION_COOKIE)?.value);
  await clearSessionCookie();
  store.delete("cpc_cart");
  return { ok: true };
});
