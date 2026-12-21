import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { adjustStock, effectivePrice, listProducts, saveProduct } from "@/server/catalog";
import { addItem, cartView, createCart, findCart, removeItem, setItemQuantity } from "@/server/cart";
import { buildQuote } from "@/server/pricing";
import { saveCoupon } from "@/server/coupons";
import { makeCategory, makeProduct, makeUser } from "./factories";

describe("cadastro de produtos", () => {
  it("cria produto com estoque inicial registrado e SKU único", async () => {
    const admin = await makeUser("ADMIN");
    const cat = await makeCategory();
    const base = { name: "Shampoo Neutro", description: "Para todos os pelos", priceCents: 3990, categoryId: cat.id, stock: 7, sku: "sh-001", active: true, featured: true, images: [{ url: "/illustrations/produto-higiene.svg", alt: "Shampoo" }] };
    const p = await saveProduct(base, { userId: admin.id, canEditPrices: true });
    expect(p!.slug).toBe("shampoo-neutro");
    expect(p!.sku).toBe("SH-001");
    expect(await prisma.stockMovement.count({ where: { productId: p!.id } })).toBe(1);
    await expect(saveProduct({ ...base, name: "Outro" }, { userId: admin.id, canEditPrices: true })).rejects.toMatchObject({ status: 409 });
  });

  it("valida promoção menor que o preço e URLs de imagem", async () => {
    const admin = await makeUser("ADMIN");
    const cat = await makeCategory();
    const base = { name: "X", description: "d", priceCents: 1000, categoryId: cat.id, stock: 1, sku: "X1", active: true, featured: false };
    await expect(saveProduct({ ...base, promoPriceCents: 1500 }, { userId: admin.id, canEditPrices: true })).rejects.toThrow();
    await expect(saveProduct({ ...base, images: [{ url: "javascript:alert(1)", alt: "x" }] }, { userId: admin.id, canEditPrices: true })).rejects.toThrow();
  });

  it("funcionário não altera preço ao editar", async () => {
    const staff = await makeUser("STAFF");
    const p = await makeProduct({ priceCents: 5000 });
    await saveProduct(
      { name: p.name, description: "nova", priceCents: 1, promoPriceCents: null, categoryId: p.categoryId, stock: 0, sku: p.sku, active: true, featured: false },
      { id: p.id, userId: staff.id, canEditPrices: false },
    );
    const after = await prisma.product.findUniqueOrThrow({ where: { id: p.id } });
    expect(after.priceCents).toBe(5000);
    expect(after.description).toBe("nova");
  });
});

describe("estoque", () => {
  it("ajuste nunca deixa estoque negativo e registra movimentação", async () => {
    const u = await makeUser("STAFF");
    const p = await makeProduct({ stock: 3 });
    await adjustStock(p.id, { delta: 5, reason: "Compra fornecedor" }, u.id);
    await expect(adjustStock(p.id, { delta: -20, reason: "Perda" }, u.id)).rejects.toMatchObject({ status: 400 });
    const after = await prisma.product.findUniqueOrThrow({ where: { id: p.id } });
    expect(after.stock).toBe(8);
    await expect(prisma.product.update({ where: { id: p.id }, data: { stock: -1 } })).rejects.toThrow();
  });
});

describe("listagem, busca e filtros", () => {
  it("busca por nome, filtra preço efetivo e esconde inativos", async () => {
    const a = await makeProduct({ priceCents: 1000 });
    await prisma.product.update({ where: { id: a.id }, data: { name: "Bolinha Mordedor" } });
    await makeProduct({ priceCents: 9000, promoPriceCents: 2000 });
    const inactive = await makeProduct({ active: false });
    const busca = await listProducts({ q: "mordedor" });
    expect(busca.items.map((i) => i.id)).toEqual([a.id]);
    const faixa = await listProducts({ min: "15", max: "25" });
    expect(faixa.items).toHaveLength(1);
    expect(effectivePrice(faixa.items[0])).toBe(2000);
    const todos = await listProducts({});
    expect(todos.items.find((i) => i.id === inactive.id)).toBeUndefined();
    const ordem = await listProducts({ ordem: "menor-preco" });
    expect(effectivePrice(ordem.items[0])).toBe(1000);
  });
});

describe("carrinho", () => {
  it("adiciona, altera quantidade, respeita estoque e remove", async () => {
    const p = await makeProduct({ stock: 3, priceCents: 2500 });
    const { cart } = await createCart(null);
    await addItem(cart.id, { productId: p.id, quantity: 2 });
    await addItem(cart.id, { productId: p.id, quantity: 1 });
    let view = await cartView(cart.id);
    expect(view.lines[0].quantity).toBe(3);
    expect(view.subtotalCents).toBe(7500);
    await expect(addItem(cart.id, { productId: p.id, quantity: 1 })).rejects.toMatchObject({ status: 400 });
    await setItemQuantity(cart.id, { productId: p.id, quantity: 1 });
    view = await cartView(cart.id);
    expect(view.subtotalCents).toBe(2500);
    await removeItem(cart.id, p.id);
    view = await cartView(cart.id);
    expect(view.lines).toHaveLength(0);
  });

  it("não adiciona produto inativo", async () => {
    const p = await makeProduct({ active: false });
    const { cart } = await createCart(null);
    await expect(addItem(cart.id, { productId: p.id, quantity: 1 })).rejects.toMatchObject({ status: 404 });
  });

  it("persiste e mescla o carrinho do visitante ao fazer login", async () => {
    const u = await makeUser();
    const p1 = await makeProduct();
    const p2 = await makeProduct();
    const own = await createCart(u.id);
    await addItem(own.cart.id, { productId: p1.id, quantity: 1 });
    const guest = await createCart(null);
    await addItem(guest.cart.id, { productId: p1.id, quantity: 1 });
    await addItem(guest.cart.id, { productId: p2.id, quantity: 2 });
    const merged = await findCart(guest.token, u.id);
    expect(merged!.id).toBe(own.cart.id);
    const view = await cartView(merged!.id);
    expect(view.count).toBe(4);
  });

  it("carrinho de outro usuário não é acessível pelo token (IDOR)", async () => {
    const dono = await makeUser();
    const intruso = await makeUser();
    const { token } = await createCart(dono.id);
    const c = await findCart(token, intruso.id);
    expect(c).toBeNull();
    expect(await findCart(token, null)).toBeNull();
  });
});

describe("preços e descontos (servidor é a fonte da verdade)", () => {
  it("usa preço promocional do banco e ignora qualquer preço enviado", async () => {
    const p = await makeProduct({ priceCents: 10000, promoPriceCents: 8000 });
    const q = await buildQuote({ items: [{ productId: p.id, quantity: 2, unitPriceCents: 1 } as never] });
    expect(q.subtotalCents).toBe(16000);
    expect(q.totalCents).toBe(16000);
  });

  it("cupom percentual, fixo, mínimo, validade e limite", async () => {
    const p = await makeProduct({ priceCents: 10000 });
    await saveCoupon({ code: "pet10", type: "PERCENT", value: 10, active: true });
    await saveCoupon({ code: "MENOS50", type: "FIXED", value: 50000, active: true });
    await saveCoupon({ code: "MIN200", type: "PERCENT", value: 10, minSubtotalCents: 20000, active: true });
    await saveCoupon({ code: "VELHO", type: "PERCENT", value: 10, expiresAt: "2020-01-01", active: true });
    await saveCoupon({ code: "ESGOTADO", type: "PERCENT", value: 10, maxUses: 1, active: true });
    await prisma.coupon.update({ where: { code: "ESGOTADO" }, data: { usedCount: 1 } });
    const items = [{ productId: p.id, quantity: 1 }];
    expect((await buildQuote({ items, couponCode: "PET10" })).discountCents).toBe(1000);
    // Desconto fixo nunca passa do subtotal.
    const fixed = await buildQuote({ items, couponCode: "menos50" });
    expect(fixed.discountCents).toBe(10000);
    expect(fixed.totalCents).toBe(0);
    for (const code of ["MIN200", "VELHO", "ESGOTADO", "NAOEXISTE"]) {
      const q = await buildQuote({ items, couponCode: code });
      expect(q.discountCents).toBe(0);
      expect(q.couponError).toBeTruthy();
      await expect(buildQuote({ items, couponCode: code, shipping: { method: "PICKUP" } }, { strict: true })).rejects.toBeTruthy();
    }
  });

  it("frete por faixa de CEP, frete grátis acima de valor e CEP sem cobertura", async () => {
    const p = await makeProduct({ priceCents: 10000 });
    await prisma.shippingZone.create({ data: { name: "Centro", cepStart: "01000000", cepEnd: "01999999", priceCents: 1500, freeAboveCents: 15000 } });
    const items = [{ productId: p.id, quantity: 1 }];
    const q = await buildQuote({ items, shipping: { method: "DELIVERY", cep: "01310-100" } });
    expect(q.shippingCents).toBe(1500);
    expect(q.totalCents).toBe(11500);
    const free = await buildQuote({ items: [{ productId: p.id, quantity: 2 }], shipping: { method: "DELIVERY", cep: "01310100" } });
    expect(free.shippingCents).toBe(0);
    const none = await buildQuote({ items, shipping: { method: "DELIVERY", cep: "90000000" } });
    expect(none.shippingError).toMatch(/Ainda não entregamos/);
    const pickup = await buildQuote({ items, shipping: { method: "PICKUP" } });
    expect(pickup.shippingCents).toBe(0);
    await saveCoupon({ code: "FRETEGRATIS", type: "FREE_SHIPPING", value: 0, active: true });
    const fg = await buildQuote({ items, couponCode: "FRETEGRATIS", shipping: { method: "DELIVERY", cep: "01310100" } });
    expect(fg.shippingCents).toBe(0);
  });
});
