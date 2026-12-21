"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { api } from "@/lib/api-client";
import { useToast } from "./Toast";
import { CartIcon } from "./icons";

export function AddToCartButton({
  productId,
  stock,
  withQuantity = false,
  compact = false,
}: {
  productId: string;
  stock: number;
  withQuantity?: boolean;
  compact?: boolean;
}) {
  const [qty, setQty] = useState(1);
  const [busy, setBusy] = useState(false);
  const [, startTransition] = useTransition();
  const router = useRouter();
  const toast = useToast();

  if (stock < 1) {
    return (
      <button type="button" disabled className={`btn bg-gray-100 text-ink-soft ${compact ? "btn-sm w-full" : ""}`}>
        Esgotado
      </button>
    );
  }

  async function add() {
    setBusy(true);
    try {
      await api("/api/cart/items", { body: { productId, quantity: qty } });
      toast("Adicionado ao carrinho!");
      startTransition(() => router.refresh());
    } catch (e) {
      toast(e instanceof Error ? e.message : "Não foi possível adicionar.", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`flex items-center gap-3 ${compact ? "w-full" : "flex-wrap"}`}>
      {withQuantity && (
        <div className="flex items-center rounded-full border-2 border-brand-100" role="group" aria-label="Quantidade">
          <button type="button" className="h-11 w-11 rounded-full text-xl font-bold hover:bg-brand-50" onClick={() => setQty((q) => Math.max(1, q - 1))} aria-label="Diminuir quantidade">
            −
          </button>
          <span className="w-8 text-center font-bold" aria-live="polite">{qty}</span>
          <button type="button" className="h-11 w-11 rounded-full text-xl font-bold hover:bg-brand-50" onClick={() => setQty((q) => Math.min(stock, 99, q + 1))} aria-label="Aumentar quantidade">
            +
          </button>
        </div>
      )}
      <button type="button" onClick={add} disabled={busy} className={`btn-primary ${compact ? "btn-sm w-full" : ""}`}>
        <CartIcon className="h-5 w-5" />
        {busy ? "Adicionando..." : "Adicionar ao carrinho"}
      </button>
    </div>
  );
}
