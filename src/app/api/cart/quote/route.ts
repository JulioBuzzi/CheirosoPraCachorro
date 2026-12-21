import { z } from "zod";
import { route, readJson, clientIp } from "@/server/http/api";
import { currentUser } from "@/server/auth/current";
import { currentCart } from "@/server/http/cart-cookie";
import { cartView } from "@/server/cart";
import { enforce } from "@/server/ratelimit";

const schema = z.object({
  couponCode: z.string().trim().max(30).optional().nullable(),
  shippingMethod: z.enum(["PICKUP", "DELIVERY"]).optional().nullable(),
  cep: z.string().max(12).optional().nullable(),
});

/** Prévia de totais (cupom + frete). Apenas leitura; os valores são refeitos no checkout. */
export const POST = route(async (req) => {
  await enforce(`quote:${clientIp(req)}`, 60, 60);
  const body = schema.parse(await readJson(req));
  const user = await currentUser();
  const cart = await currentCart(user?.id ?? null);
  return cartView(cart?.id, {
    userId: user?.id,
    couponCode: body.couponCode,
    shipping: body.shippingMethod ? { method: body.shippingMethod, cep: body.cep } : null,
  });
});
