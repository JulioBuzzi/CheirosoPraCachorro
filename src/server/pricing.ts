import { prisma, type Tx } from "@/lib/db";
import { badRequest, HttpError } from "@/lib/errors";
import { effectivePrice } from "./catalog";
import { evaluateCoupon } from "./coupons";
import { quoteShipping, type ShippingQuote } from "./shipping";

export const MAX_QTY_PER_ITEM = 99;

export type QuoteLine = {
  productId: string;
  name: string;
  slug: string;
  sku: string;
  imageUrl: string | null;
  unitPriceCents: number;
  listPriceCents: number;
  quantity: number;
  totalCents: number;
  stock: number;
};

export type Quote = {
  lines: QuoteLine[];
  subtotalCents: number;
  discountCents: number;
  shippingCents: number;
  totalCents: number;
  coupon: { id: string; code: string; freeShipping: boolean } | null;
  couponError: string | null;
  shipping: ShippingQuote | null;
  shippingError: string | null;
  problems: string[];
};

/**
 * Calcula o pedido inteiramente no servidor a partir do banco de dados.
 * Nenhum preço, desconto ou frete vindo do navegador é considerado.
 * Em modo `strict` (checkout) qualquer problema vira erro.
 */
export async function buildQuote(
  input: {
    items: { productId: string; quantity: number }[];
    couponCode?: string | null;
    shipping?: { method: "PICKUP" | "DELIVERY"; cep?: string | null } | null;
    userId?: string | null;
  },
  opts: { strict?: boolean; tx?: Tx } = {},
): Promise<Quote> {
  const tx = opts.tx ?? prisma;
  const problems: string[] = [];
  const merged = new Map<string, number>();
  for (const it of input.items) {
    if (!Number.isInteger(it.quantity) || it.quantity < 1) continue;
    merged.set(it.productId, Math.min(MAX_QTY_PER_ITEM, (merged.get(it.productId) ?? 0) + it.quantity));
  }
  const products = await tx.product.findMany({
    where: { id: { in: [...merged.keys()] } },
    include: { images: { orderBy: { position: "asc" }, take: 1 }, category: { select: { active: true } } },
  });
  const lines: QuoteLine[] = [];
  for (const [productId, qty] of merged) {
    const p = products.find((x) => x.id === productId);
    if (!p || !p.active || !p.category.active) {
      problems.push(`Um produto do seu carrinho não está mais disponível${p ? `: ${p.name}` : ""}.`);
      continue;
    }
    if (p.stock < qty) {
      problems.push(p.stock === 0 ? `${p.name} está esgotado.` : `${p.name}: apenas ${p.stock} unidade(s) em estoque.`);
      if (p.stock === 0) continue;
    }
    const quantity = Math.min(qty, p.stock);
    const unit = effectivePrice(p);
    lines.push({
      productId: p.id,
      name: p.name,
      slug: p.slug,
      sku: p.sku,
      imageUrl: p.images[0]?.url ?? null,
      unitPriceCents: unit,
      listPriceCents: p.priceCents,
      quantity,
      totalCents: unit * quantity,
      stock: p.stock,
    });
  }
  if (opts.strict && problems.length) throw new HttpError(409, problems.join(" "), "CART_CHANGED");
  if (opts.strict && lines.length === 0) throw badRequest("Seu carrinho está vazio.");

  const subtotalCents = lines.reduce((s, l) => s + l.totalCents, 0);

  let discountCents = 0;
  let coupon: Quote["coupon"] = null;
  let couponError: string | null = null;
  if (input.couponCode) {
    try {
      const c = await evaluateCoupon(input.couponCode, subtotalCents, input.userId ?? null, tx);
      discountCents = c.discountCents;
      coupon = { id: c.coupon.id, code: c.coupon.code, freeShipping: c.freeShipping };
    } catch (e) {
      if (opts.strict) throw e;
      couponError = e instanceof Error ? e.message : "Cupom inválido.";
    }
  }

  let shipping: ShippingQuote | null = null;
  let shippingError: string | null = null;
  if (input.shipping) {
    try {
      shipping = await quoteShipping(input.shipping.method, input.shipping.cep, subtotalCents - discountCents, tx);
    } catch (e) {
      if (opts.strict) throw e;
      shippingError = e instanceof Error ? e.message : "Frete indisponível.";
    }
  } else if (opts.strict) {
    throw badRequest("Escolha a forma de entrega.");
  }
  let shippingCents = shipping?.priceCents ?? 0;
  if (coupon?.freeShipping) shippingCents = 0;

  const totalCents = Math.max(0, subtotalCents - discountCents) + shippingCents;
  return { lines, subtotalCents, discountCents, shippingCents, totalCents, coupon, couponError, shipping, shippingError, problems };
}
