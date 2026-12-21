import { route, readJson } from "@/server/http/api";
import { requirePermission } from "@/server/auth/current";
import { idSchema } from "@/lib/validation";
import { audit } from "@/server/audit";
import { syncPayment } from "@/server/payments/sync";
import { mercadoPagoGateway } from "@/server/payments/mercadopago";
import { HttpError } from "@/lib/errors";

/** Reconsulta os pagamentos do pedido diretamente na API do Mercado Pago. */
export const POST = route<{ id: string }>(async (_req, { params }) => {
  const user = await requirePermission("orders:write");
  const id = idSchema.parse((await params).id);
  if (!mercadoPagoGateway.isConfigured()) throw new HttpError(503, "Mercado Pago não configurado.");
  const ids = await mercadoPagoGateway.findPaymentIds(id);
  const results = [];
  for (const pid of ids) results.push(await syncPayment(pid, mercadoPagoGateway));
  await audit(user.id, "order.sync_payment", "Order", id, { found: ids.length });
  return { found: ids.length, results };
});
