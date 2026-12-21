import { z } from "zod";
import { prisma } from "@/lib/db";
import { badRequest, notFound } from "@/lib/errors";
import { randomToken, sha256 } from "@/lib/crypto";
import { idSchema } from "@/lib/validation";
import { MAX_QTY_PER_ITEM, buildQuote } from "./pricing";

export const CART_COOKIE = "cpc_cart";

/** Localiza o carrinho do visitante (cookie) e/ou do usuário logado. */
export async function findCart(token: string | null | undefined, userId: string | null) {
  const byToken = token && token.length < 100 ? await prisma.cart.findUnique({ where: { tokenHash: sha256(token) } }) : null;
  // Um carrinho com dono só pode ser usado por esse dono.
  if (byToken && byToken.userId && byToken.userId !== userId) return userId ? await userCart(userId) : null;
  if (userId) {
    const own = await userCart(userId);
    if (byToken && !byToken.userId) {
      // Visitante fez login: mescla o carrinho anônimo no do usuário.
      if (own && own.id !== byToken.id) {
        await mergeCarts(byToken.id, own.id);
        return own;
      }
      return prisma.cart.update({ where: { id: byToken.id }, data: { userId } });
    }
    return own ?? byToken;
  }
  return byToken;
}

async function userCart(userId: string) {
  return prisma.cart.findFirst({ where: { userId }, orderBy: { updatedAt: "desc" } });
}

async function mergeCarts(fromId: string, toId: string) {
  const items = await prisma.cartItem.findMany({ where: { cartId: fromId } });
  await prisma.$transaction(async (tx) => {
    for (const it of items) {
      const existing = await tx.cartItem.findUnique({ where: { cartId_productId: { cartId: toId, productId: it.productId } } });
      await tx.cartItem.upsert({
        where: { cartId_productId: { cartId: toId, productId: it.productId } },
        create: { cartId: toId, productId: it.productId, quantity: it.quantity },
        update: { quantity: Math.min(MAX_QTY_PER_ITEM, (existing?.quantity ?? 0) + it.quantity) },
      });
    }
    await tx.cart.delete({ where: { id: fromId } });
  });
}

export async function createCart(userId: string | null) {
  const token = randomToken(24);
  const cart = await prisma.cart.create({ data: { tokenHash: sha256(token), userId } });
  return { cart, token };
}

export const addItemSchema = z.object({ productId: idSchema, quantity: z.number().int().min(1).max(MAX_QTY_PER_ITEM).default(1) });
export const setQtySchema = z.object({ productId: idSchema, quantity: z.number().int().min(0).max(MAX_QTY_PER_ITEM) });

export async function addItem(cartId: string, input: unknown) {
  const { productId, quantity } = addItemSchema.parse(input);
  const product = await prisma.product.findFirst({ where: { id: productId, active: true, category: { active: true } } });
  if (!product) throw notFound("Produto indisponível.");
  const existing = await prisma.cartItem.findUnique({ where: { cartId_productId: { cartId, productId } } });
  const desired = Math.min(MAX_QTY_PER_ITEM, (existing?.quantity ?? 0) + quantity);
  if (product.stock < 1) throw badRequest("Produto esgotado.");
  if (desired > product.stock) throw badRequest(`Temos apenas ${product.stock} unidade(s) de ${product.name} em estoque.`);
  await prisma.cartItem.upsert({
    where: { cartId_productId: { cartId, productId } },
    create: { cartId, productId, quantity: desired },
    update: { quantity: desired },
  });
  await prisma.cart.update({ where: { id: cartId }, data: { updatedAt: new Date() } });
}

export async function setItemQuantity(cartId: string, input: unknown) {
  const { productId, quantity } = setQtySchema.parse(input);
  if (quantity === 0) {
    await prisma.cartItem.deleteMany({ where: { cartId, productId } });
    return;
  }
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) throw notFound("Produto indisponível.");
  if (quantity > product.stock) throw badRequest(`Temos apenas ${product.stock} unidade(s) de ${product.name} em estoque.`);
  await prisma.cartItem.updateMany({ where: { cartId, productId }, data: { quantity } });
}

export async function removeItem(cartId: string, productId: string) {
  await prisma.cartItem.deleteMany({ where: { cartId, productId } });
}

export async function clearCart(cartId: string) {
  await prisma.cartItem.deleteMany({ where: { cartId } });
}

export async function cartItems(cartId: string | null | undefined) {
  if (!cartId) return [];
  return prisma.cartItem.findMany({ where: { cartId }, select: { productId: true, quantity: true }, orderBy: { id: "asc" } });
}

export async function cartView(
  cartId: string | null | undefined,
  opts: { couponCode?: string | null; shipping?: { method: "PICKUP" | "DELIVERY"; cep?: string | null } | null; userId?: string | null } = {},
) {
  const items = await cartItems(cartId);
  const quote = await buildQuote({ items, couponCode: opts.couponCode, shipping: opts.shipping, userId: opts.userId });
  return { ...quote, count: quote.lines.reduce((s, l) => s + l.quantity, 0) };
}
