"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "@/lib/api-client";
import { formatBRL } from "@/lib/money";
import { useToast } from "../Toast";
import { TrashIcon } from "../icons";
import { Summary } from "./Summary";
import type { CartData } from "./types";

export function CartView() {
  const [data, setData] = useState<CartData | null>(null);
  const [coupon, setCoupon] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState<string | null>(null);
  const [method, setMethod] = useState<"PICKUP" | "DELIVERY">("PICKUP");
  const [cep, setCep] = useState("");
  const [busy, setBusy] = useState<string | null>(null);
  const toast = useToast();
  const router = useRouter();

  const refresh = useCallback(
    async (opts?: { coupon?: string | null; method?: "PICKUP" | "DELIVERY"; cep?: string }) => {
      const c = opts?.coupon !== undefined ? opts.coupon : appliedCoupon;
      const m = opts?.method ?? method;
      const z = opts?.cep ?? cep;
      const res = await api<CartData>("/api/cart/quote", {
        body: { couponCode: c, shippingMethod: m === "DELIVERY" && z.replace(/\D/g, "").length !== 8 ? null : m, cep: z },
      });
      setData(res);
      return res;
    },
    [appliedCoupon, method, cep],
  );

  useEffect(() => {
    refresh().catch(() => toast("Não foi possível carregar o carrinho.", "error"));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function changeQty(productId: string, quantity: number) {
    setBusy(productId);
    try {
      if (quantity <= 0) await api(`/api/cart/items?productId=${productId}`, { method: "DELETE" });
      else await api("/api/cart/items", { method: "PATCH", body: { productId, quantity } });
      await refresh();
      router.refresh();
    } catch (e) {
      toast(e instanceof Error ? e.message : "Erro ao atualizar.", "error");
    } finally {
      setBusy(null);
    }
  }

  async function applyCoupon(e: React.FormEvent) {
    e.preventDefault();
    if (!coupon.trim()) return;
    const res = await refresh({ coupon: coupon.trim() });
    if (res.couponError) toast(res.couponError, "error");
    else {
      setAppliedCoupon(coupon.trim());
      toast("Cupom aplicado!");
    }
  }

  if (!data) return <div className="card h-64 animate-pulse" aria-busy="true" aria-label="Carregando carrinho" />;

  if (data.lines.length === 0) {
    return (
      <div className="card mx-auto max-w-lg p-10 text-center">
        <p className="text-6xl" aria-hidden="true">🛒</p>
        <h2 className="mt-4 font-display text-2xl font-bold">Seu carrinho está vazio</h2>
        <p className="mt-2 text-ink-soft">Que tal escolher um mimo para o seu pet?</p>
        {data.problems.map((p) => (
          <p key={p} className="mt-3 rounded-xl bg-yellow-50 p-3 text-sm text-yellow-900">{p}</p>
        ))}
        <Link href="/produtos" className="btn-primary mt-6">Ir para a loja</Link>
      </div>
    );
  }

  const checkoutHref = `/checkout?${new URLSearchParams({ ...(appliedCoupon ? { cupom: appliedCoupon } : {}), entrega: method, ...(cep ? { cep } : {}) })}`;

  return (
    <div className="grid gap-8 lg:grid-cols-[1fr_360px]">
      <div className="space-y-4">
        {data.problems.map((p) => (
          <p key={p} className="rounded-2xl bg-yellow-50 p-4 text-yellow-900 ring-1 ring-yellow-200" role="alert">{p}</p>
        ))}
        <ul className="space-y-4">
          {data.lines.map((l) => (
            <li key={l.productId} className="card flex gap-4 p-4">
              <Link href={`/produtos/${l.slug}`} className="relative h-20 w-20 shrink-0 overflow-hidden rounded-2xl bg-pink-50 sm:h-24 sm:w-24">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={l.imageUrl ?? "/illustrations/produto-brinquedos.svg"} alt="" className="h-full w-full object-cover" loading="lazy" />
              </Link>
              <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <Link href={`/produtos/${l.slug}`} className="font-display text-lg font-semibold hover:text-brand-700">{l.name}</Link>
                  <p className="text-sm text-ink-soft">
                    {formatBRL(l.unitPriceCents)} cada
                    {l.listPriceCents > l.unitPriceCents && <span className="ml-2 line-through">{formatBRL(l.listPriceCents)}</span>}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                  <div className="flex items-center rounded-full border-2 border-brand-100" role="group" aria-label={`Quantidade de ${l.name}`}>
                    <button type="button" disabled={busy === l.productId} onClick={() => changeQty(l.productId, l.quantity - 1)} className="h-10 w-10 rounded-full text-lg font-bold hover:bg-brand-50" aria-label="Diminuir">−</button>
                    <span className="w-8 text-center font-bold">{l.quantity}</span>
                    <button type="button" disabled={busy === l.productId || l.quantity >= l.stock} onClick={() => changeQty(l.productId, l.quantity + 1)} className="h-10 w-10 rounded-full text-lg font-bold hover:bg-brand-50 disabled:opacity-40" aria-label="Aumentar">+</button>
                  </div>
                  <span className="ml-auto font-bold sm:w-24 sm:text-right">{formatBRL(l.totalCents)}</span>
                  <button type="button" onClick={() => changeQty(l.productId, 0)} className="rounded-full p-2 text-ink-soft hover:bg-red-50 hover:text-red-600" aria-label={`Remover ${l.name}`}>
                    <TrashIcon className="h-5 w-5" />
                  </button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
      <aside className="space-y-4">
        <form onSubmit={applyCoupon} className="card space-y-2 p-5">
          <label htmlFor="cupom" className="label">Cupom de desconto</label>
          <div className="flex gap-2">
            <input id="cupom" value={coupon} onChange={(e) => setCoupon(e.target.value.toUpperCase())} className="input" maxLength={30} placeholder="CÓDIGO" />
            <button className="btn-secondary btn-sm">Aplicar</button>
          </div>
          {appliedCoupon && data.coupon && (
            <button type="button" className="link text-sm" onClick={() => { setAppliedCoupon(null); setCoupon(""); refresh({ coupon: null }); }}>
              Remover cupom {data.coupon.code}
            </button>
          )}
        </form>
        <div className="card space-y-3 p-5">
          <span className="label">Entrega</span>
          <div className="grid grid-cols-2 gap-2">
            {(["PICKUP", "DELIVERY"] as const).map((m) => (
              <button
                key={m}
                type="button"
                onClick={() => { setMethod(m); refresh({ method: m }); }}
                className={`rounded-2xl border-2 px-3 py-2 font-semibold ${method === m ? "border-brand-600 bg-brand-50 text-brand-700" : "border-brand-100"}`}
                aria-pressed={method === m}
              >
                {m === "PICKUP" ? "Retirar na loja" : "Receber em casa"}
              </button>
            ))}
          </div>
          {method === "DELIVERY" && (
            <form onSubmit={(e) => { e.preventDefault(); refresh().then((r) => r.shippingError && toast(r.shippingError, "error")); }} className="flex gap-2">
              <input value={cep} onChange={(e) => setCep(e.target.value)} className="input" inputMode="numeric" placeholder="CEP" maxLength={9} aria-label="CEP" />
              <button className="btn-secondary btn-sm">Calcular</button>
            </form>
          )}
          {data.shippingError && <p className="text-sm text-red-700">{data.shippingError}</p>}
        </div>
        <Summary data={data}>
          <Link href={checkoutHref} className={`btn-primary w-full ${data.problems.length ? "pointer-events-none opacity-60" : ""}`} aria-disabled={data.problems.length > 0}>
            Finalizar compra
          </Link>
          <p className="text-center text-xs text-ink-soft">Valores conferidos novamente no pagamento.</p>
        </Summary>
      </aside>
    </div>
  );
}
