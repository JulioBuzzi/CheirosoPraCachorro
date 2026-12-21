import { Header } from "@/components/Header";
import { Footer } from "@/components/Footer";
import { WhatsAppButton } from "@/components/WhatsAppButton";
import { currentUser } from "@/server/auth/current";
import { currentCart } from "@/server/http/cart-cookie";
import { getSettings } from "@/server/settings";
import { isStaffRole } from "@/server/auth/permissions";
import { prisma } from "@/lib/db";

export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  const [cart, settings, categories] = await Promise.all([
    currentCart(user?.id ?? null),
    getSettings(),
    prisma.category.findMany({ where: { active: true }, orderBy: { sortOrder: "asc" }, select: { name: true, slug: true } }),
  ]);
  const count = cart ? (await prisma.cartItem.aggregate({ _sum: { quantity: true }, where: { cartId: cart.id } }))._sum.quantity ?? 0 : 0;
  return (
    <>
      <Header cartCount={count} userName={user?.name ?? null} isStaff={isStaffRole(user?.role)} />
      <main id="conteudo">{children}</main>
      <Footer settings={settings} categories={categories} />
      <WhatsAppButton number={settings.whatsappNumber} />
    </>
  );
}
