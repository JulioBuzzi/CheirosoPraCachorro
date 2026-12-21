"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "@/lib/api-client";
import { useToast } from "../Toast";

const DAYS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
type H = { weekday: number; openTime: string; closeTime: string; active: boolean };

export function HoursEditor({ initial }: { initial: H[] }) {
  const [rows, setRows] = useState<H[]>(DAYS.map((_, i) => initial.find((h) => h.weekday === i) ?? { weekday: i, openTime: "09:00", closeTime: "18:00", active: false }));
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  const router = useRouter();
  const upd = (i: number, p: Partial<H>) => setRows((r) => r.map((x, j) => (j === i ? { ...x, ...p } : x)));
  return (
    <form
      className="space-y-3"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api("/api/admin/schedule/hours", { method: "PUT", body: rows });
          toast("Horários salvos!");
          router.refresh();
        } catch (err) {
          toast(err instanceof Error ? err.message : "Erro", "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      {rows.map((r, i) => (
        <div key={r.weekday} className="flex flex-wrap items-center gap-3">
          <label className="flex w-32 items-center gap-2 font-semibold">
            <input type="checkbox" className="h-5 w-5 accent-pink-600" checked={r.active} onChange={(e) => upd(i, { active: e.target.checked })} /> {DAYS[i]}
          </label>
          <input type="time" className="input w-32" value={r.openTime} onChange={(e) => upd(i, { openTime: e.target.value })} disabled={!r.active} aria-label={`Abertura ${DAYS[i]}`} />
          <span>às</span>
          <input type="time" className="input w-32" value={r.closeTime} onChange={(e) => upd(i, { closeTime: e.target.value })} disabled={!r.active} aria-label={`Fechamento ${DAYS[i]}`} />
        </div>
      ))}
      <button className="btn-primary" disabled={busy}>Salvar expediente</button>
    </form>
  );
}
