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

/** Botão de exclusão com confirmação; depois de excluir, volta para `redirectTo` (ou recarrega a lista). */
export function DeleteButton({
  url,
  itemName,
  redirectTo,
  label = "Excluir",
  className = "btn-danger btn-sm",
}: {
  url: string;
  itemName: string;
  redirectTo?: string;
  label?: string;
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
      aria-label={`${label} ${itemName}`}
      onClick={async () => {
        if (!window.confirm(`Excluir "${itemName}" de vez?\n\nEssa ação não pode ser desfeita.`)) return;
        setBusy(true);
        try {
          await api(url, { method: "DELETE" });
          toast("Excluído!");
          if (redirectTo) router.push(redirectTo);
          router.refresh();
        } catch (e) {
          toast(e instanceof Error ? e.message : "Erro", "error");
          setBusy(false);
        }
      }}
    >
      {busy ? "Excluindo..." : label}
    </button>
  );
}

/** Ajuste de estoque com seletor: [−] quantidade [+]. Negativo = saída, positivo = entrada. */
export function StockAdjust({ productId, currentStock }: { productId: string; currentStock: number }) {
  const [delta, setDelta] = useState(0);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const router = useRouter();
  const toast = useToast();
  const min = -currentStock;
  const max = 9999;
  const clamp = (n: number) => Math.min(max, Math.max(min, Number.isFinite(n) ? Math.trunc(n) : 0));
  const next = currentStock + delta;
  return (
    <form
      className="flex flex-wrap items-end gap-3"
      onSubmit={async (e) => {
        e.preventDefault();
        if (delta === 0) return;
        setBusy(true);
        try {
          await api(`/api/admin/products/${productId}/stock`, { body: { delta, reason } });
          toast("Estoque ajustado!");
          setDelta(0);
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
        <span className="label" id="delta-label">Quantidade</span>
        <div className="flex items-center gap-2" role="group" aria-labelledby="delta-label">
          <button
            type="button"
            className="btn-outline h-11 w-11 !p-0 text-2xl leading-none"
            onClick={() => setDelta((d) => clamp(d - 1))}
            disabled={busy || delta <= min}
            aria-label="Diminuir 1"
          >
            −
          </button>
          <input
            id="delta"
            type="number"
            inputMode="numeric"
            className={`input w-24 text-center text-lg font-bold ${delta > 0 ? "text-green-700" : delta < 0 ? "text-red-700" : ""}`}
            value={delta}
            min={min}
            max={max}
            onChange={(e) => setDelta(clamp(Number(e.target.value)))}
            aria-labelledby="delta-label"
          />
          <button
            type="button"
            className="btn-outline h-11 w-11 !p-0 text-2xl leading-none"
            onClick={() => setDelta((d) => clamp(d + 1))}
            disabled={busy || delta >= max}
            aria-label="Aumentar 1"
          >
            +
          </button>
        </div>
        <p className="mt-1 text-sm text-ink-soft" aria-live="polite">
          {delta === 0 ? "Use + para entrada e − para saída" : <>Estoque vai de {currentStock} para <strong>{next}</strong></>}
        </p>
      </div>
      <div className="min-w-48 flex-1">
        <label className="label" htmlFor="reason">Motivo</label>
        <input id="reason" className="input" value={reason} onChange={(e) => setReason(e.target.value)} placeholder="Compra de fornecedor, perda, inventário..." maxLength={160} required />
      </div>
      <button className="btn-secondary mb-6" disabled={busy || delta === 0}>{busy ? "Salvando..." : "Ajustar estoque"}</button>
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
