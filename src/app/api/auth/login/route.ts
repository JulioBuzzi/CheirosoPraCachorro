import { route, readJson, clientIp } from "@/server/http/api";
import { login } from "@/server/users";
import { setSessionCookie } from "@/server/auth/current";
import { currentCart } from "@/server/http/cart-cookie";
import { isStaffRole } from "@/server/auth/permissions";

export const POST = route(async (req) => {
  const { user, session } = await login(await readJson(req), clientIp(req));
  await setSessionCookie(session.token, session.expiresAt);
  await currentCart(user.id); // mescla o carrinho de visitante
  return { user: { name: user.name }, isStaff: isStaffRole(user.role) };
});
