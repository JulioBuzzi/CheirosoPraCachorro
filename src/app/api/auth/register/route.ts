import { route, readJson, clientIp } from "@/server/http/api";
import { registerCustomer } from "@/server/users";
import { setSessionCookie } from "@/server/auth/current";
import { currentCart } from "@/server/http/cart-cookie";

export const POST = route(async (req) => {
  const { user, session } = await registerCustomer(await readJson(req), clientIp(req));
  await setSessionCookie(session.token, session.expiresAt);
  await currentCart(user.id); // associa o carrinho de visitante à nova conta
  return { user: { name: user.name } };
});
