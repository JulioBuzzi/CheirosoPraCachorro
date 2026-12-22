import { describe, expect, it } from "vitest";
import { prisma } from "@/lib/db";
import { addItem, createCart } from "@/server/cart";
import { createOrderFromCart } from "@/server/orders";
import { adjustStock, deleteProduct } from "@/server/catalog";
import { can } from "@/server/auth/permissions";
import { FakeGateway, makeProduct, makeUser } from "./factories";

describe("exclusão de produto", () => {
  it("exclui produto sem vendas junto com imagens, histórico de estoque e itens de carrinho", async () => {
    const admin = await makeUser("ADMIN");
    const customer = await makeUser();
    const product = await makeProduct({ stock: 5 });
    await prisma.productImage.create({ data: { productId: product.id, url: "/uploads/x.png", alt: "", position: 0 } });
    await adjustStock(product.id, { delta: 3, reason: "Compra" }, admin.id);
    const { cart } = await createCart(customer.id);
    await addItem(cart.id, { productId: product.id, quantity: 1 });

    await deleteProduct(product.id);

    expect(await prisma.product.findUnique({ where: { id: product.id } })).toBeNull();
    expect(await prisma.productImage.count({ where: { productId: product.id } })).toBe(0);
    expect(await prisma.stockMovement.count({ where: { productId: product.id } })).toBe(0);
    expect(await prisma.cartItem.count({ where: { productId: product.id } })).toBe(0);
  });

  it("recusa excluir produto que já está em pedido (409) e mantém o produto", async () => {
    const customer = await makeUser();
    const product = await makeProduct({ stock: 5 });
    const { cart } = await createCart(customer.id);
    await addItem(cart.id, { productId: product.id, quantity: 1 });
    await createOrderFromCart(customer, cart.id, { customerName: "Ana", customerPhone: "11999998888", shippingMethod: "PICKUP" }, new FakeGateway());

    await expect(deleteProduct(product.id)).rejects.toMatchObject({ status: 409 });
    expect(await prisma.product.findUnique({ where: { id: product.id } })).not.toBeNull();
  });

  it("produto inexistente responde 404", async () => {
    await expect(deleteProduct("c" + "x".repeat(24))).rejects.toMatchObject({ status: 404 });
  });

  it("só administrador pode excluir; funcionário não", () => {
    expect(can("ADMIN", "products:delete")).toBe(true);
    expect(can("STAFF", "products:delete")).toBe(false);
    expect(can("CUSTOMER", "products:delete")).toBe(false);
  });
});
