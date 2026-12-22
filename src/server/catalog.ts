import { z } from "zod";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { badRequest, conflict, notFound } from "@/lib/errors";
import { centsSchema, idSchema, imageUrlSchema, optionalText, requiredText, slugSchema } from "@/lib/validation";
import { slugify } from "@/lib/slug";

/** Preço efetivo de venda (promoção válida tem prioridade). */
export function effectivePrice(p: { priceCents: number; promoPriceCents: number | null }) {
  return p.promoPriceCents != null && p.promoPriceCents > 0 && p.promoPriceCents < p.priceCents ? p.promoPriceCents : p.priceCents;
}

export const SORTS = {
  relevancia: "Mais relevantes",
  "menor-preco": "Menor preço",
  "maior-preco": "Maior preço",
  novidades: "Novidades",
  nome: "Nome (A-Z)",
} as const;
export type SortKey = keyof typeof SORTS;

export const listQuerySchema = z.object({
  q: z.string().trim().max(80).optional(),
  categoria: z.string().trim().max(80).optional(),
  ordem: z.enum(Object.keys(SORTS) as [SortKey, ...SortKey[]]).optional().catch(undefined),
  min: z.coerce.number().min(0).max(100000).optional().catch(undefined),
  max: z.coerce.number().min(0).max(100000).optional().catch(undefined),
  promo: z.enum(["1"]).optional().catch(undefined),
  pagina: z.coerce.number().int().min(1).max(500).optional().catch(undefined),
});

export const PAGE_SIZE = 12;

export async function listProducts(raw: Record<string, string | undefined>) {
  const q = listQuerySchema.parse(raw);
  const where: Prisma.ProductWhereInput = { active: true, category: { active: true } };
  if (q.q) {
    where.OR = [
      { name: { contains: q.q, mode: "insensitive" } },
      { description: { contains: q.q, mode: "insensitive" } },
      { sku: { equals: q.q, mode: "insensitive" } },
    ];
  }
  if (q.categoria) where.category = { slug: q.categoria, active: true };
  if (q.promo) where.promoPriceCents = { not: null };
  // Filtro de faixa de preço considera o preço efetivo; feito em SQL por coalesce.
  let idsInRange: string[] | undefined;
  if (q.min != null || q.max != null) {
    const min = Math.round((q.min ?? 0) * 100);
    const max = Math.round((q.max ?? 100000) * 100);
    const rows = await prisma.$queryRaw<{ id: string }[]>`
      SELECT id FROM "Product" WHERE active = true AND COALESCE("promoPriceCents", "priceCents") BETWEEN ${min} AND ${max}`;
    idsInRange = rows.map((r) => r.id);
    where.id = { in: idsInRange };
  }
  const orderBy: Prisma.ProductOrderByWithRelationInput[] =
    q.ordem === "menor-preco"
      ? [{ priceCents: "asc" }]
      : q.ordem === "maior-preco"
        ? [{ priceCents: "desc" }]
        : q.ordem === "novidades"
          ? [{ createdAt: "desc" }]
          : q.ordem === "nome"
            ? [{ name: "asc" }]
            : [{ featured: "desc" }, { createdAt: "desc" }];
  const page = q.pagina ?? 1;
  const [total, items] = await Promise.all([
    prisma.product.count({ where }),
    prisma.product.findMany({
      where,
      orderBy,
      include: { images: { orderBy: { position: "asc" }, take: 1 }, category: { select: { name: true, slug: true } } },
      skip: (page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
    }),
  ]);
  // Ordenação por preço efetivo (promoções) na página atual.
  if (q.ordem === "menor-preco") items.sort((a, b) => effectivePrice(a) - effectivePrice(b));
  if (q.ordem === "maior-preco") items.sort((a, b) => effectivePrice(b) - effectivePrice(a));
  return { items, total, page, pages: Math.max(1, Math.ceil(total / PAGE_SIZE)), query: q };
}

export async function getProductBySlug(slug: string) {
  return prisma.product.findFirst({
    where: { slug, active: true, category: { active: true } },
    include: { images: { orderBy: { position: "asc" } }, category: true },
  });
}

export async function relatedProducts(productId: string, categoryId: string, take = 4) {
  return prisma.product.findMany({
    where: { active: true, categoryId, id: { not: productId } },
    include: { images: { orderBy: { position: "asc" }, take: 1 } },
    orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
    take,
  });
}

export async function featuredProducts(take = 8) {
  return prisma.product.findMany({
    where: { active: true, featured: true, category: { active: true } },
    include: { images: { orderBy: { position: "asc" }, take: 1 }, category: { select: { name: true, slug: true } } },
    orderBy: { updatedAt: "desc" },
    take,
  });
}

// ---------- Administração ----------

const optionalInt = z.union([z.number().int().min(0).max(1_000_000), z.null()]).optional().transform((v) => v ?? null);

export const productSchema = z
  .object({
    name: requiredText(120, "Nome"),
    slug: z.union([slugSchema, z.literal("")]).optional(),
    description: requiredText(5000, "Descrição"),
    priceCents: centsSchema.min(1, "Preço obrigatório"),
    promoPriceCents: z.union([centsSchema, z.null()]).optional().transform((v) => v || null),
    categoryId: idSchema,
    stock: z.number().int().min(0).max(1_000_000),
    sku: requiredText(40, "SKU").pipe(z.string().regex(/^[A-Za-z0-9\-_.]+$/, "SKU deve conter letras, números, - _ .")),
    weightGrams: optionalInt,
    lengthCm: optionalInt,
    widthCm: optionalInt,
    heightCm: optionalInt,
    active: z.boolean(),
    featured: z.boolean(),
    images: z.array(z.object({ url: imageUrlSchema, alt: optionalText(160) })).max(8).default([]),
  })
  .refine((p) => p.promoPriceCents == null || p.promoPriceCents < p.priceCents, {
    message: "O preço promocional deve ser menor que o preço normal",
    path: ["promoPriceCents"],
  });

function uniqueError(e: unknown): never {
  if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") {
    const target = String((e.meta as { target?: unknown })?.target ?? "");
    throw conflict(target.includes("sku") ? "SKU já utilizado por outro produto." : "Já existe um item com este endereço (slug).");
  }
  throw e;
}

/**
 * Cria/atualiza produto. Quem não tem a permissão `prices:write` não altera
 * preço nem promoção (o campo é ignorado em atualizações e exigido no padrão em criação).
 */
export async function saveProduct(
  input: unknown,
  opts: { id?: string; userId: string; canEditPrices: boolean },
) {
  const data = productSchema.parse(input);
  const slug = data.slug || slugify(data.name);
  if (!slug) throw badRequest("Nome inválido para gerar o endereço do produto.");
  const category = await prisma.category.findUnique({ where: { id: data.categoryId } });
  if (!category) throw badRequest("Categoria inexistente.");
  const images = data.images.map((img, i) => ({ url: img.url, alt: img.alt ?? data.name, position: i }));
  const base = {
    name: data.name,
    slug,
    description: data.description,
    categoryId: data.categoryId,
    sku: data.sku.toUpperCase(),
    weightGrams: data.weightGrams,
    lengthCm: data.lengthCm,
    widthCm: data.widthCm,
    heightCm: data.heightCm,
    active: data.active,
    featured: data.featured,
  };
  try {
    if (!opts.id) {
      return await prisma.$transaction(async (tx) => {
        const p = await tx.product.create({
          data: {
            ...base,
            priceCents: data.priceCents,
            promoPriceCents: opts.canEditPrices ? data.promoPriceCents : null,
            stock: data.stock,
            images: { create: images },
          },
        });
        if (data.stock > 0) {
          await tx.stockMovement.create({ data: { productId: p.id, delta: data.stock, reason: "Estoque inicial", userId: opts.userId } });
        }
        return p;
      });
    }
    const existing = await prisma.product.findUnique({ where: { id: opts.id } });
    if (!existing) throw notFound("Produto não encontrado.");
    return await prisma.$transaction(async (tx) => {
      await tx.productImage.deleteMany({ where: { productId: opts.id } });
      // Estoque é alterado apenas por ajuste explícito (adjustStock) para manter o histórico.
      return tx.product.update({
        where: { id: opts.id },
        data: {
          ...base,
          ...(opts.canEditPrices ? { priceCents: data.priceCents, promoPriceCents: data.promoPriceCents } : {}),
          images: { create: images },
        },
      });
    });
  } catch (e) {
    uniqueError(e);
  }
}

export const stockAdjustSchema = z.object({
  delta: z.number().int().min(-1_000_000).max(1_000_000).refine((d) => d !== 0, "Informe a quantidade"),
  reason: requiredText(160, "Motivo"),
});

/**
 * Exclui um produto de vez (imagens, histórico de estoque e itens de carrinho vão junto).
 * Produtos que já aparecem em pedidos NÃO podem ser excluídos, para não quebrar o
 * histórico de vendas: nesses casos o caminho é desativar.
 */
export async function deleteProduct(id: string) {
  return prisma.$transaction(async (tx) => {
    const product = await tx.product.findUnique({ where: { id }, select: { id: true, name: true, sku: true, _count: { select: { orderItems: true } } } });
    if (!product) throw notFound("Produto não encontrado.");
    if (product._count.orderItems > 0) {
      throw conflict("Este produto já foi vendido e não pode ser excluído. Desative-o para tirá-lo da loja.");
    }
    try {
      await tx.product.delete({ where: { id } });
    } catch (e) {
      // Um pedido criado no mesmo instante também bloqueia a exclusão (chave estrangeira).
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2003") {
        throw conflict("Este produto já foi vendido e não pode ser excluído. Desative-o para tirá-lo da loja.");
      }
      throw e;
    }
    return { name: product.name, sku: product.sku };
  });
}

/** Ajuste atômico de estoque: nunca deixa negativo. */
export async function adjustStock(productId: string, input: unknown, userId: string) {
  const { delta, reason } = stockAdjustSchema.parse(input);
  return prisma.$transaction(async (tx) => {
    const updated = await tx.product.updateMany({
      where: { id: productId, ...(delta < 0 ? { stock: { gte: -delta } } : {}) },
      data: { stock: { increment: delta } },
    });
    if (updated.count !== 1) throw badRequest("Estoque insuficiente para essa baixa (ou produto inexistente).");
    await tx.stockMovement.create({ data: { productId, delta, reason, userId } });
    return tx.product.findUniqueOrThrow({ where: { id: productId }, select: { id: true, stock: true } });
  });
}

export const categorySchema = z.object({
  name: requiredText(60, "Nome"),
  slug: z.union([slugSchema, z.literal("")]).optional(),
  description: optionalText(300),
  icon: optionalText(8),
  active: z.boolean(),
  sortOrder: z.number().int().min(0).max(1000).default(0),
});

export async function saveCategory(input: unknown, id?: string) {
  const data = categorySchema.parse(input);
  const payload = { ...data, slug: data.slug || slugify(data.name) };
  try {
    return id
      ? await prisma.category.update({ where: { id }, data: payload })
      : await prisma.category.create({ data: payload });
  } catch (e) {
    uniqueError(e);
  }
}

export async function deleteCategory(id: string) {
  const count = await prisma.product.count({ where: { categoryId: id } });
  if (count > 0) throw conflict("Não é possível excluir uma categoria com produtos. Desative-a ou mova os produtos.");
  await prisma.category.delete({ where: { id } });
}
