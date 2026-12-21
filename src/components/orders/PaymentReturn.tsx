import Link from "next/link";
import { notFound } from "next/navigation";
import { pageRequireUser } from "@/server/auth/current";
import { getOwnOrder } from "@/server/orders";
import { syncPayment } from "@/server/payments/sync";
import { mercadoPagoGateway } from "@/server/payments/mercadopago";
import { getSettings } from "@/server/settings";
import { idSchema } from "@/lib/validation";
import { OrderDetails } from "./OrderDetails";
import { WhatsAppLink } from "../whatsapp";
import { logger } from "@/lib/logger";

type Variant = "aprovado" | "pendente" | "recusado" | "recebido";

const COPY: Record<Variant, { emoji: string; title: string }> = {
  aprovado: { emoji: "🎉", title: "Oba! Recebemos o seu pedido" },
  pendente: { emoji: "⏳", title: "Pagamento pendente" },
  recusado: { emoji: "😿", title: "Pagamento não aprovado" },
  recebido: { emoji: "🐾", title: "Pedido recebido" },
};

/**
 * Página de retorno do Mercado Pago. Os parâmetros da URL NÃO são usados para
 * marcar o pedido como pago: apenas disparam uma consulta à API do Mercado Pago,
 * e o status exibido é sempre o que está gravado no banco.
 */
export async function PaymentReturn({ variant, searchParams }: { variant: Variant; searchParams: Record<string, string | undefined> }) {
  const orderId = searchParams.external_reference ?? searchParams.pedido;
  const parsed = idSchema.safeParse(orderId);
  const user = await pageRequireUser(`/pagamento/${variant}`);
  if (!parsed.success) notFound();
  let order = await getOwnOrder(user.id, parsed.data);
  if (!order) notFound();

  const paymentId = searchParams.payment_id ?? searchParams.collection_id;
  if (paymentId && /^\d{1,20}$/.test(paymentId) && mercadoPagoGateway.isConfigured() && order.paymentStatus !== "APPROVED") {
    try {
      await syncPayment(paymentId, mercadoPagoGateway);
      order = (await getOwnOrder(user.id, parsed.data))!;
    } catch (e) {
      logger.warn("payment_return_sync_failed", { orderId: order.id, error: e instanceof Error ? e.message : String(e) });
    }
  }
  const settings = await getSettings();

  // O texto principal reflete o status real do pedido.
  const real: Variant =
    order.paymentStatus === "APPROVED" ? "aprovado" : order.paymentStatus === "REJECTED" || order.paymentStatus === "CANCELLED" ? "recusado" : variant === "recebido" ? "recebido" : "pendente";
  const copy = COPY[real];

  return (
    <div className="container-page max-w-3xl py-12">
      <div className="mb-8 text-center">
        <p className="text-6xl" aria-hidden="true">{copy.emoji}</p>
        <h1 className="section-title mt-3">{copy.title}</h1>
        <p className="mt-3 text-ink-soft">
          {real === "aprovado" && "Pagamento confirmado pelo Mercado Pago. Já vamos separar tudo com muito carinho!"}
          {real === "pendente" &&
            "Assim que o Mercado Pago confirmar o pagamento, seu pedido será atualizado automaticamente. Se você pagou com Pix, isso costuma levar poucos minutos."}
          {real === "recusado" && "O pagamento não foi aprovado. Você pode tentar novamente com outro meio de pagamento enquanto o pedido estiver aberto."}
          {real === "recebido" && "Seu pedido foi registrado. Acompanhe o status abaixo."}
        </p>
      </div>
      <OrderDetails order={order} />
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        {order.status === "PENDING_PAYMENT" && order.checkoutUrl && order.expiresAt > new Date() && real !== "aprovado" && (
          <a href={order.checkoutUrl} className="btn-primary">Tentar pagar novamente</a>
        )}
        <Link href={`/conta/pedidos/${order.id}`} className="btn-secondary">Acompanhar pedido</Link>
        <WhatsAppLink number={settings.whatsappNumber} message={`Olá! Preciso de ajuda com o pedido #${order.number}.`}>
          Falar sobre o pedido
        </WhatsAppLink>
      </div>
    </div>
  );
}
