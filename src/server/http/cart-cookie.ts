import "server-only";
import { cookies } from "next/headers";
import { CART_COOKIE, createCart, findCart } from "../cart";
import { isProduction } from "@/lib/env";

const CART_TTL = 60 * 60 * 24 * 60; // 60 dias

/** Carrinho atual do visitante/usuário; cria se `create` for verdadeiro. */
export async function currentCart(userId: string | null, create = false) {
  const store = await cookies();
  const token = store.get(CART_COOKIE)?.value;
  const cart = await findCart(token, userId);
  if (cart || !create) return cart;
  const created = await createCart(userId);
  store.set(CART_COOKIE, created.token, { httpOnly: true, secure: isProduction(), sameSite: "lax", path: "/", maxAge: CART_TTL });
  return created.cart;
}
