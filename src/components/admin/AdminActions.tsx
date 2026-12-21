"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToast } from "../Toast";

/** Botão que envia uma requisição JSON e atualiza a página. */
export function ActionButton({
  url,
  method = "PATCH",
  body,
  label,
  confirm,
  className = "btn-outline btn-sm",
}: {
  url: string;
  method?: "POST" | "PATCH" | "PUT" | "DELETE";
  body?: unknown;
  label: string;
  confirm?: string;
  className?: string;
}) {
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        if (confirm && !window.confirm(confirm)) return;
        setBusy(true);
        try {
          await api(url, { method, body: body ?? (method === "DELETE" ? undefined : {}) });
          toast("Feito!");
          router.refresh();
        } catch (e) {
          toast(e instanceof Error ? e.message : "Erro", "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "..." : label}
    </button>
  );
}

export function StockAdjust({ productId }: { productId: string }) {
  const [delta, setDelta] = useState("");
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();
  return (
    <form
      className="flex flex-wrap items-end gap-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api(`/api/admin/products/${productId}/stock`, { body: { delta: Number(delta), reason } });
          toast("Estoque ajustado!");
          setDelta("");
          setReason("");
          router.refresh();
        } catch (err) {
          toast(err instanceof Error ? err.message : "Erro", "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      <div>
        <label className="label" htmlFor="delta">Quantidade (+ entrada / − saída)</label>
        <input id="delta" type="number" className="input w-40" value={delta} onChange={(e) => setDelta(e.target.value)} placeholder="ex.: 10 ou -2" required />
      </div>
      <div className="min-w-48 flex-1">
        <label className="label" htmlFor="reason">Motivo</label>
        <input id="reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Compra de fornecedor, perda, inventário..." required />
      </div>
      <button className="btn-secondary btn-sm" disabled={busy}>Ajustar</button>
    </form>
  );
}

export function NotesForm({ url, initial, status }: { url: string; initial: string; status: string }) {
  const [notes, setNotes] = useState(initial);
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();
  return (
    <form
      className="space-y-2"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api(url, { method: "PATCH", body: { status, adminNotes: notes } });
          toast("Observação salva!");
          router.refresh();
        } catch (err) {
          toast(err instanceof Error ? err.message : "Erro", "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      <label className="label" htmlFor="notes">Observações internas</label>
      <textarea id="notes" className="input min-h-24" value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={1000} />
      <button className="btn-secondary btn-sm" disabled={busy}>Salvar observação</button>
    </form>
  );
}
