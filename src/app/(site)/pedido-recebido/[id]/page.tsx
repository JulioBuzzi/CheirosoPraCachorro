import type { Metadata } from "next";
import { PaymentReturn } from "@/components/orders/PaymentReturn";

export const metadata: Metadata = { title: "Pedido recebido", robots: { index: false } };

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  return <PaymentReturn variant="recebido" searchParams={{ pedido: (await params).id }} />;
}
