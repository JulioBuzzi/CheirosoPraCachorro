import { route, readJson, clientIp } from "@/server/http/api";
import { requireUser } from "@/server/auth/current";
import { currentCart } from "@/server/http/cart-cookie";
import { createOrderFromCart, expirePendingOrders } from "@/server/orders";
import { mercadoPagoGateway } from "@/server/payments/mercadopago";
import { enforce } from "@/server/ratelimit";
import { badRequest } from "@/lib/errors";

export const POST = route(async (req) => {
  const user = await requireUser();
  await enforce(`checkout:${user.id}`, 10, 600);
  await enforce(`checkout-ip:${clientIp(req)}`, 30, 600);
  // Libera reservas vencidas antes de reservar (complementa o cron).
  await expirePendingOrders().catch(() => 0);
  const cart = await currentCart(user.id);
  if (!cart) throw badRequest("Seu carrinho está vazio.");
  return createOrderFromCart(user, cart.id, await readJson(req), mercadoPagoGateway);
});
