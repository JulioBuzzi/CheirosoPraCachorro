/**
 * Contrato do gateway de pagamento. A implementação real é o Mercado Pago;
 * nos testes automatizados usamos um dublê que implementa esta mesma interface.
 */
export type GatewayPayment = {
  id: string;
  status: string; // approved | pending | in_process | authorized | rejected | cancelled | refunded | charged_back
  statusDetail: string | null;
  externalReference: string | null;
  transactionAmount: number; // em reais (como retorna a API)
  currencyId: string | null;
  paymentTypeId: string | null;
  liveMode: boolean;
};

export type PreferenceInput = {
  orderId: string;
  orderNumber: number;
  totalCents: number;
  description: string;
  payer: { name: string; email: string; phone: string };
  expiresAt: Date;
};

export interface PaymentGateway {
  isConfigured(): boolean;
  createPreference(input: PreferenceInput): Promise<{ id: string; checkoutUrl: string }>;
  getPayment(id: string): Promise<GatewayPayment>;
  /** IDs de pagamentos vinculados a um pedido (busca por external_reference). */
  findPaymentIds(orderId: string): Promise<string[]>;
}
