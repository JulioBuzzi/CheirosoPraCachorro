"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { formatBRL } from "@/lib/money";

type Service = { id: string; name: string; priceCents: number; durationMinutes: number; sizes: string[] };
type Slot = { time: string; available: boolean };

const SIZES: Record<string, string> = {
  MINI: "Mini (até 4 kg)",
  PEQUENO: "Pequeno (4 a 10 kg)",
  MEDIO: "Médio (10 a 25 kg)",
  GRANDE: "Grande (25 a 45 kg)",
  GIGANTE: "Gigante (acima de 45 kg)",
};

export function BookingForm({
  services,
  initialServiceId,
  profile,
  minDate,
  maxDate,
}: {
  services: Service[];
  initialServiceId?: string;
  profile: { name: string; phone: string };
  minDate: string;
  maxDate: string;
}) {
  const [form, setForm] = useState({
    serviceId: services.find((s) => s.id === initialServiceId)?.id ?? services[0]?.id ?? "",
    customerName: profile.name,
    phone: profile.phone,
    petName: "",
    species: "CACHORRO",
    petSize: "PEQUENO",
    date: minDate,
    time: "",
    notes: "",
  });
  const [slots, setSlots] = useState<Slot[] | null>(null);
  const [reason, setReason] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [done, setDone] = useState<{ startsAt: string; service: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const service = useMemo(() => services.find((s) => s.id === form.serviceId), [services, form.serviceId]);

  useEffect(() => {
    if (!form.serviceId || !form.date) return;
    let cancel = false;
    setSlots(null);
    setReason(null);
    api<{ slots: Slot[]; reason?: string }>(`/api/availability?serviceId=${form.serviceId}&date=${form.date}`)
      .then((r) => {
        if (cancel) return;
        setSlots(r.slots);
        setReason(r.reason ?? null);
        setForm((f) => (r.slots.some((s) => s.time === f.time && s.available) ? f : { ...f, time: "" }));
      })
      .catch((e) => !cancel && setReason(e.message));
    return () => {
      cancel = true;
    };
  }, [form.serviceId, form.date]);

  useEffect(() => {
    if (service && service.sizes.length && !service.sizes.includes(form.petSize)) setForm((f) => ({ ...f, petSize: service.sizes[0] }));
  }, [service, form.petSize]);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [k]: e.target.value }));

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!form.time) {
      setError("Escolha um horário disponível.");
      return;
    }
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const r = await api<{ startsAt: string; service: string }>("/api/appointments", { body: form });
      setDone(r);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFields(err.fields ?? {});
        if (err.code === "SLOT_TAKEN") setForm((f) => ({ ...f, time: "", date: f.date }));
      } else setError("Não foi possível agendar.");
    } finally {
      setBusy(false);
    }
  }

  if (done) {
    const d = new Date(done.startsAt);
    return (
      <div className="card mx-auto max-w-xl animate-pop p-10 text-center">
        <p className="text-6xl" aria-hidden="true">🛁</p>
        <h2 className="mt-3 font-display text-3xl font-bold">Agendamento solicitado!</h2>
        <p className="mt-3 text-lg">
          {done.service} para <strong>{form.petName}</strong> em{" "}
          <strong>{d.toLocaleString("pt-BR", { timeZone: "America/Sao_Paulo", dateStyle: "full", timeStyle: "short" })}</strong>.
        </p>
        <p className="mt-2 text-ink-soft">Vamos confirmar o horário e avisar você. Acompanhe em “Meus agendamentos”.</p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link href="/conta/agendamentos" className="btn-primary">Meus agendamentos</Link>
          <button type="button" className="btn-outline" onClick={() => { setDone(null); setForm((f) => ({ ...f, time: "", petName: "", notes: "" })); }}>
            Novo agendamento
          </button>
        </div>
      </div>
    );
  }

  const err = (k: string) => fields[k] && <p className="mt-1 text-sm text-red-700">{fields[k]}</p>;

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_360px]" noValidate>
      <div className="space-y-6">
        <fieldset className="card space-y-4 p-6">
          <legend className="font-display text-xl font-bold">1. Serviço</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {services.map((s) => (
              <label key={s.id} className={`cursor-pointer rounded-2xl border-2 p-4 transition ${form.serviceId === s.id ? "border-pink bg-pink-50" : "border-brand-100 hover:border-brand"}`}>
                <input type="radio" name="service" className="sr-only" checked={form.serviceId === s.id} onChange={() => setForm((f) => ({ ...f, serviceId: s.id }))} />
                <span className="block font-bold">{s.name}</span>
                <span className="text-sm text-ink-soft">a partir de {formatBRL(s.priceCents)} • ~{s.durationMinutes} min</span>
              </label>
            ))}
          </div>
        </fieldset>

        <fieldset className="card space-y-4 p-6">
          <legend className="font-display text-xl font-bold">2. Sobre o pet</legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="label" htmlFor="petName">Nome do pet</label>
              <input id="petName" className="input" value={form.petName} onChange={set("petName")} required maxLength={60} />
              {err("petName")}
            </div>
            <div>
              <label className="label" htmlFor="species">Espécie</label>
              <select id="species" className="input" value={form.species} onChange={set("species")}>
                <option value="CACHORRO">Cachorro</option>
                <option value="GATO">Gato</option>
                <option value="OUTRO">Outro</option>
              </select>
            </div>
            <div>
              <label className="label" htmlFor="petSize">Porte</label>
              <select id="petSize" className="input" value={form.petSize} onChange={set("petSize")}>
                {(service?.sizes.length ? service.sizes : Object.keys(SIZES)).map((s) => (
                  <option key={s} value={s}>{SIZES[s]}</option>
                ))}
              </select>
            </div>
          </div>
        </fieldset>

        <fieldset className="card space-y-4 p-6">
          <legend className="font-display text-xl font-bold">3. Data e horário</legend>
          <div className="max-w-xs">
            <label className="label" htmlFor="date">Data</label>
            <input id="date" type="date" className="input" value={form.date} min={minDate} max={maxDate} onChange={set("date")} required />
          </div>
          {reason && <p className="rounded-2xl bg-yellow-50 p-3 text-yellow-900">{reason}</p>}
          {slots === null && !reason && <p className="text-ink-soft">Carregando horários...</p>}
          {slots && slots.length > 0 && (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-5 md:grid-cols-6" role="radiogroup" aria-label="Horários">
              {slots.map((s) => (
                <button
                  key={s.time}
                  type="button"
                  role="radio"
                  aria-checked={form.time === s.time}
                  disabled={!s.available}
                  onClick={() => setForm((f) => ({ ...f, time: s.time }))}
                  className={`rounded-xl py-2 font-bold transition ${
                    form.time === s.time
                      ? "bg-pink text-ink shadow-pink"
                      : s.available
                        ? "bg-brand-50 text-brand-700 hover:bg-brand-100"
                        : "cursor-not-allowed bg-gray-100 text-gray-400 line-through"
                  }`}
                >
                  {s.time}
                </button>
              ))}
            </div>
          )}
          {slots && slots.length > 0 && !slots.some((s) => s.available) && <p className="text-ink-soft">Sem horários livres neste dia. Tente outra data.</p>}
        </fieldset>

        <fieldset className="card space-y-4 p-6">
          <legend className="font-display text-xl font-bold">4. Contato</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="customerName">Seu nome</label>
              <input id="customerName" className="input" value={form.customerName} onChange={set("customerName")} required autoComplete="name" />
              {err("customerName")}
            </div>
            <div>
              <label className="label" htmlFor="bphone">Telefone / WhatsApp</label>
              <input id="bphone" className="input" value={form.phone} onChange={set("phone")} required inputMode="tel" autoComplete="tel" />
              {err("phone")}
            </div>
          </div>
          <div>
            <label className="label" htmlFor="notes">Observações (opcional)</label>
            <textarea id="notes" className="input min-h-20" value={form.notes} onChange={set("notes")} maxLength={500} placeholder="Ex.: tem medo de secador, alergia a algum produto..." />
          </div>
        </fieldset>
      </div>

      <aside>
        <div className="card sticky top-28 space-y-3 p-6">
          <h2 className="font-display text-xl font-bold">Resumo</h2>
          <p><strong>Serviço:</strong> {service?.name ?? "—"}</p>
          <p><strong>Data:</strong> {form.date ? new Date(`${form.date}T12:00:00`).toLocaleDateString("pt-BR") : "—"}</p>
          <p><strong>Horário:</strong> {form.time || "—"}</p>
          {service && <p><strong>A partir de:</strong> {formatBRL(service.priceCents)}</p>}
          {error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
          <button className="btn-primary w-full" disabled={busy || !form.time}>{busy ? "Agendando..." : "Solicitar agendamento"}</button>
          <p className="text-xs text-ink-soft">O pagamento do serviço é feito no atendimento. Você receberá a confirmação da loja.</p>
        </div>
      </aside>
    </form>
  );
}
