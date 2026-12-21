"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { Summary } from "./Summary";
import type { CartData } from "./types";

type Profile = { name: string; phone: string; cep: string; street: string; number: string; complement: string; district: string; city: string; state: string };

export function CheckoutForm({
  profile,
  initial,
  pickupEnabled,
  deliveryEnabled,
  pickupInstructions,
  paymentsEnabled,
}: {
  profile: Profile;
  initial: { coupon: string; method: "PICKUP" | "DELIVERY"; cep: string };
  pickupEnabled: boolean;
  deliveryEnabled: boolean;
  pickupInstructions: string;
  paymentsEnabled: boolean;
}) {
  const [form, setForm] = useState({ ...profile, cep: initial.cep || profile.cep, couponCode: initial.coupon, notes: "" });
  const [method, setMethod] = useState<"PICKUP" | "DELIVERY">(
    initial.method === "DELIVERY" && deliveryEnabled ? "DELIVERY" : pickupEnabled ? "PICKUP" : "DELIVERY",
  );
  const [data, setData] = useState<CartData | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);

  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm((f) => ({ ...f, [k]: e.target.value }));

  async function quote(m = method, cep = form.cep, couponCode = form.couponCode) {
    const validCep = cep.replace(/\D/g, "").length === 8;
    const res = await api<CartData>("/api/cart/quote", {
      body: { couponCode: couponCode || null, shippingMethod: m === "DELIVERY" && !validCep ? null : m, cep },
    });
    setData(res);
  }

  useEffect(() => {
    quote().catch(() => setError("Não foi possível carregar o resumo."));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    setFields({});
    try {
      const res = await api<{ checkoutUrl: string }>("/api/checkout", {
        body: {
          customerName: form.name,
          customerPhone: form.phone,
          shippingMethod: method,
          cep: form.cep,
          street: form.street,
          number: form.number,
          complement: form.complement,
          district: form.district,
          city: form.city,
          state: form.state,
          couponCode: form.couponCode || null,
          notes: form.notes,
        },
      });
      // Redireciona para o checkout seguro do Mercado Pago (Pix, cartão e outros).
      window.location.assign(res.checkoutUrl);
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFields(err.fields ?? {});
        if (err.code === "CART_CHANGED" || err.code === "OUT_OF_STOCK") quote().catch(() => {});
      } else setError("Não foi possível iniciar o pagamento.");
      setBusy(false);
    }
  }

  if (data && data.lines.length === 0) {
    return (
      <div className="card mx-auto max-w-lg p-10 text-center">
        <p className="font-display text-2xl font-bold">Seu carrinho está vazio</p>
        <Link href="/produtos" className="btn-primary mt-6">Ir para a loja</Link>
      </div>
    );
  }

  const err = (k: string) => fields[k] && <p className="mt-1 text-sm text-red-700">{fields[k]}</p>;

  return (
    <form onSubmit={submit} className="grid gap-8 lg:grid-cols-[1fr_380px]" noValidate>
      <div className="space-y-6">
        <fieldset className="card space-y-4 p-6">
          <legend className="font-display text-xl font-bold">Seus dados</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="name">Nome completo</label>
              <input id="name" className="input" value={form.name} onChange={set("name")} required autoComplete="name" />
              {err("customerName")}
            </div>
            <div>
              <label className="label" htmlFor="phone">Telefone / WhatsApp</label>
              <input id="phone" className="input" value={form.phone} onChange={set("phone")} required inputMode="tel" autoComplete="tel" />
              {err("customerPhone")}
            </div>
          </div>
        </fieldset>

        <fieldset className="card space-y-4 p-6">
          <legend className="font-display text-xl font-bold">Entrega</legend>
          <div className="grid gap-3 sm:grid-cols-2">
            {pickupEnabled && (
              <label className={`cursor-pointer rounded-2xl border-2 p-4 ${method === "PICKUP" ? "border-brand-600 bg-brand-50" : "border-brand-100"}`}>
                <input type="radio" name="method" className="sr-only" checked={method === "PICKUP"} onChange={() => { setMethod("PICKUP"); quote("PICKUP"); }} />
                <span className="font-bold">Retirar na loja</span>
                <span className="block text-sm text-ink-soft">Sem custo</span>
              </label>
            )}
            {deliveryEnabled && (
              <label className={`cursor-pointer rounded-2xl border-2 p-4 ${method === "DELIVERY" ? "border-brand-600 bg-brand-50" : "border-brand-100"}`}>
                <input type="radio" name="method" className="sr-only" checked={method === "DELIVERY"} onChange={() => { setMethod("DELIVERY"); quote("DELIVERY"); }} />
                <span className="font-bold">Receber em casa</span>
                <span className="block text-sm text-ink-soft">Conforme o CEP</span>
              </label>
            )}
          </div>
          {method === "PICKUP" && pickupInstructions && <p className="rounded-2xl bg-pink-50 p-3 text-sm">{pickupInstructions}</p>}
          {method === "DELIVERY" && (
            <div className="grid gap-4 sm:grid-cols-6">
              <div className="sm:col-span-2">
                <label className="label" htmlFor="cep">CEP</label>
                <input id="cep" className="input" value={form.cep} onChange={set("cep")} onBlur={() => quote()} inputMode="numeric" autoComplete="postal-code" maxLength={9} />
                {err("cep")}
              </div>
              <div className="sm:col-span-4">
                <label className="label" htmlFor="street">Rua</label>
                <input id="street" className="input" value={form.street} onChange={set("street")} autoComplete="address-line1" />
                {err("street")}
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="number">Número</label>
                <input id="number" className="input" value={form.number} onChange={set("number")} />
                {err("number")}
              </div>
              <div className="sm:col-span-4">
                <label className="label" htmlFor="complement">Complemento</label>
                <input id="complement" className="input" value={form.complement} onChange={set("complement")} autoComplete="address-line2" />
              </div>
              <div className="sm:col-span-2">
                <label className="label" htmlFor="district">Bairro</label>
                <input id="district" className="input" value={form.district} onChange={set("district")} />
                {err("district")}
              </div>
              <div className="sm:col-span-3">
                <label className="label" htmlFor="city">Cidade</label>
                <input id="city" className="input" value={form.city} onChange={set("city")} autoComplete="address-level2" />
                {err("city")}
              </div>
              <div className="sm:col-span-1">
                <label className="label" htmlFor="state">UF</label>
                <input id="state" className="input uppercase" value={form.state} onChange={set("state")} maxLength={2} autoComplete="address-level1" />
                {err("state")}
              </div>
            </div>
          )}
          {data?.shippingError && <p className="text-sm text-red-700" role="alert">{data.shippingError}</p>}
        </fieldset>

        <fieldset className="card space-y-4 p-6">
          <legend className="font-display text-xl font-bold">Cupom e observações</legend>
          <div className="flex gap-2">
            <input className="input" placeholder="Cupom (opcional)" value={form.couponCode} onChange={(e) => setForm((f) => ({ ...f, couponCode: e.target.value.toUpperCase() }))} aria-label="Cupom" maxLength={30} />
            <button type="button" className="btn-secondary btn-sm" onClick={() => quote()}>Aplicar</button>
          </div>
          {data?.couponError && form.couponCode && <p className="text-sm text-red-700">{data.couponError}</p>}
          <textarea className="input min-h-20" placeholder="Observações para o pedido (opcional)" value={form.notes} onChange={set("notes")} maxLength={500} aria-label="Observações" />
        </fieldset>
      </div>

      <aside className="space-y-4">
        {data ? (
          <Summary data={data}>
            <ul className="space-y-1 border-t border-brand-100 pt-3 text-sm text-ink-soft">
              {data.lines.map((l) => (
                <li key={l.productId} className="flex justify-between gap-2"><span>{l.quantity}× {l.name}</span></li>
              ))}
            </ul>
            {error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
            {!paymentsEnabled && (
              <p className="rounded-2xl bg-yellow-50 p-3 text-sm text-yellow-900">O pagamento online ainda não foi ativado pela loja.</p>
            )}
            <button className="btn-primary w-full" disabled={busy || !paymentsEnabled || data.problems.length > 0}>
              {busy ? "Abrindo pagamento..." : "Pagar com Mercado Pago"}
            </button>
            <p className="text-center text-xs text-ink-soft">
              Você será levado ao ambiente seguro do Mercado Pago para pagar com Pix, cartão e outras opções. Não armazenamos dados de cartão.
            </p>
          </Summary>
        ) : (
          <div className="card h-64 animate-pulse" />
        )}
      </aside>
    </form>
  );
}
