import { route, readJson, clientIp } from "@/server/http/api";
import { currentUser } from "@/server/auth/current";
import { currentCart } from "@/server/http/cart-cookie";
import { addItem, cartView, removeItem, setItemQuantity } from "@/server/cart";
import { enforce } from "@/server/ratelimit";
import { idSchema } from "@/lib/validation";

async function ctx(req: Parameters<Parameters<typeof route>[0]>[0], create: boolean) {
  await enforce(`cart:${clientIp(req)}`, 120, 60);
  const user = await currentUser();
  const cart = await currentCart(user?.id ?? null, create);
  return { user, cart };
}

export const POST = route(async (req) => {
  const { user, cart } = await ctx(req, true);
  await addItem(cart!.id, await readJson(req));
  return cartView(cart!.id, { userId: user?.id });
});

export const PATCH = route(async (req) => {
  const { user, cart } = await ctx(req, false);
  if (cart) await setItemQuantity(cart.id, await readJson(req));
  return cartView(cart?.id, { userId: user?.id });
});

export const DELETE = route(async (req) => {
  const { user, cart } = await ctx(req, false);
  const productId = idSchema.parse(req.nextUrl.searchParams.get("productId"));
  if (cart) await removeItem(cart.id, productId);
  return cartView(cart?.id, { userId: user?.id });
});

