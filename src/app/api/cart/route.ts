import { route } from "@/server/http/api";
import { currentUser } from "@/server/auth/current";
import { currentCart } from "@/server/http/cart-cookie";
import { cartView } from "@/server/cart";

export const GET = route(async () => {
  const user = await currentUser();
  const cart = await currentCart(user?.id ?? null);
  return cartView(cart?.id, { userId: user?.id });
});
