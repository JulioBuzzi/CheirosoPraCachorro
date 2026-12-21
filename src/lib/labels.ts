import type { AppointmentStatus, OrderStatus, PaymentStatus } from "@prisma/client";

export const ORDER_STATUS: Record<OrderStatus, { label: string; color: string }> = {
  PENDING_PAYMENT: { label: "Aguardando pagamento", color: "bg-yellow-100 text-yellow-900" },
  PAID: { label: "Pago", color: "bg-green-100 text-green-900" },
  PREPARING: { label: "Em preparação", color: "bg-brand-100 text-brand-700" },
  READY_FOR_PICKUP: { label: "Pronto para retirada", color: "bg-brand-100 text-brand-700" },
  SHIPPED: { label: "Saiu para entrega", color: "bg-brand-100 text-brand-700" },
  DELIVERED: { label: "Entregue", color: "bg-green-100 text-green-900" },
  CANCELLED: { label: "Cancelado", color: "bg-gray-100 text-gray-700" },
  EXPIRED: { label: "Expirado", color: "bg-gray-100 text-gray-700" },
  REFUNDED: { label: "Reembolsado", color: "bg-purple-100 text-purple-900" },
};

export const PAYMENT_STATUS: Record<PaymentStatus, string> = {
  PENDING: "Pendente",
  IN_PROCESS: "Em análise",
  APPROVED: "Aprovado",
  REJECTED: "Recusado",
  CANCELLED: "Cancelado",
  REFUNDED: "Estornado",
  CHARGED_BACK: "Contestado",
};

export const APPT_STATUS: Record<AppointmentStatus, { label: string; color: string }> = {
  REQUESTED: { label: "Solicitado", color: "bg-yellow-100 text-yellow-900" },
  CONFIRMED: { label: "Confirmado", color: "bg-green-100 text-green-900" },
  COMPLETED: { label: "Concluído", color: "bg-brand-100 text-brand-700" },
  CANCELLED: { label: "Cancelado", color: "bg-gray-100 text-gray-700" },
};

export const PAYMENT_METHOD: Record<string, string> = {
  pix: "Pix",
  bank_transfer: "Pix / transferência",
  credit_card: "Cartão de crédito",
  debit_card: "Cartão de débito",
  ticket: "Boleto",
  account_money: "Saldo Mercado Pago",
  prepaid_card: "Cartão pré-pago",
};
