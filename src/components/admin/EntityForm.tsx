"use client";

import { useRouter } from "next/navigation";
import { useId, useState } from "react";
import { api, ApiError, centsFromInput } from "@/lib/api-client";
import { useToast } from "../Toast";

export type Field =
  | { name: string; label: string; type: "text" | "textarea" | "email" | "password" | "date"; required?: boolean; help?: string; placeholder?: string; span?: 1 | 2; disabled?: boolean }
  | { name: string; label: string; type: "money"; required?: boolean; help?: string; span?: 1 | 2; nullable?: boolean; disabled?: boolean }
  | { name: string; label: string; type: "int"; required?: boolean; help?: string; span?: 1 | 2; nullable?: boolean; disabled?: boolean }
  | { name: string; label: string; type: "bool"; help?: string; span?: 1 | 2; disabled?: boolean }
  | { name: string; label: string; type: "select"; options: { value: string; label: string }[]; help?: string; span?: 1 | 2; disabled?: boolean }
  | { name: string; label: string; type: "multi"; options: { value: string; label: string }[]; help?: string; span?: 1 | 2 }
  | { name: string; label: string; type: "images"; help?: string; span?: 1 | 2; max?: number }
  | { name: string; label: string; type: "image"; help?: string; span?: 1 | 2 };

type Values = Record<string, unknown>;

/** Converte valores do formulário (strings) para o formato esperado pela API. */
function toPayload(fields: Field[], v: Values) {
  const out: Values = {};
  for (const f of fields) {
    const raw = v[f.name];
    if ("disabled" in f && f.disabled) continue;
    switch (f.type) {
      case "money": {
        const s = String(raw ?? "").trim();
        out[f.name] = s === "" ? (f.nullable ? null : 0) : centsFromInput(s);
        break;
      }
      case "int": {
        const s = String(raw ?? "").trim();
        out[f.name] = s === "" ? (f.nullable ? null : 0) : Number(s);
        break;
      }
      default:
        out[f.name] = raw;
    }
  }
  return out;
}

export function EntityForm({
  fields,
  initial,
  url,
  method = "POST",
  submitLabel = "Salvar",
  redirectTo,
  resetOnSuccess = false,
  extra,
}: {
  fields: Field[];
  initial: Values;
  url: string;
  method?: "POST" | "PUT" | "PATCH";
  submitLabel?: string;
  redirectTo?: string;
  resetOnSuccess?: boolean;
  extra?: Values;
}) {
  const uid = useId();
  const [values, setValues] = useState<Values>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const router = useRouter();
  const toast = useToast();
  const set = (name: string, value: unknown) => setValues((v) => ({ ...v, [name]: value }));

  async function upload(file: File): Promise<string | null> {
    if (file.size > 2 * 1024 * 1024) {
      toast("Imagem muito grande (máximo 2 MB).", "error");
      return null;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/admin/upload", { method: "POST", body: fd, credentials: "same-origin" });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Falha no envio");
      return data.url as string;
    } catch (e) {
      toast(e instanceof Error ? e.message : "Falha no envio", "error");
      return null;
    } finally {
      setUploading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setErrors({});
    try {
      const payload = { ...toPayload(fields, values), ...extra };
      if (Object.values(payload).some((x) => typeof x === "number" && Number.isNaN(x))) throw new ApiError(400, "Verifique os valores numéricos.");
      await api(url, { method, body: payload });
      toast("Salvo com sucesso!");
      if (resetOnSuccess) setValues(initial);
      if (redirectTo) router.push(redirectTo);
      router.refresh();
    } catch (err) {
      if (err instanceof ApiError) setErrors(err.fields ?? {});
      toast(err instanceof Error ? err.message : "Erro ao salvar", "error");
    } finally {
      setBusy(false);
    }
  }

  return (
    <form onSubmit={submit} className="grid gap-4 sm:grid-cols-2" noValidate>
      {fields.map((f) => {
        const id = `${uid}-${f.name}`;
        const span = f.span === 2 || f.type === "textarea" || f.type === "images" || f.type === "multi" ? "sm:col-span-2" : "";
        const err = errors[f.name] ?? Object.entries(errors).find(([k]) => k.startsWith(`${f.name}.`))?.[1];
        const v = values[f.name];
        return (
          <div key={f.name} className={span}>
            {f.type === "bool" ? (
              <label className="flex items-center gap-2 font-semibold">
                <input type="checkbox" className="h-5 w-5 accent-pink-600" checked={Boolean(v)} onChange={(e) => set(f.name, e.target.checked)} disabled={f.disabled} />
                {f.label}
              </label>
            ) : (
              <label className="label" htmlFor={id}>
                {f.label}
              </label>
            )}
            {(f.type === "text" || f.type === "email" || f.type === "password" || f.type === "date") && (
              <input id={id} type={f.type} className="input" value={String(v ?? "")} onChange={(e) => set(f.name, e.target.value)} required={f.required} placeholder={f.placeholder} disabled={f.disabled} autoComplete={f.type === "password" ? "new-password" : "off"} />
            )}
            {f.type === "textarea" && <textarea id={id} className="input min-h-28" value={String(v ?? "")} onChange={(e) => set(f.name, e.target.value)} required={f.required} />}
            {f.type === "money" && (
              <div className="relative">
                <span className="absolute left-4 top-1/2 -translate-y-1/2 text-ink-soft">R$</span>
                <input id={id} inputMode="decimal" className="input pl-11" value={String(v ?? "")} onChange={(e) => set(f.name, e.target.value)} placeholder="0,00" disabled={f.disabled} />
              </div>
            )}
            {f.type === "int" && <input id={id} type="number" step="1" className="input" value={String(v ?? "")} onChange={(e) => set(f.name, e.target.value)} disabled={f.disabled} />}
            {f.type === "select" && (
              <select id={id} className="input" value={String(v ?? "")} onChange={(e) => set(f.name, e.target.value)} disabled={f.disabled}>
                {f.options.map((o) => (
                  <option key={o.value} value={o.value}>{o.label}</option>
                ))}
              </select>
            )}
            {f.type === "multi" && (
              <div className="flex flex-wrap gap-3">
                {f.options.map((o) => {
                  const arr = (v as string[]) ?? [];
                  return (
                    <label key={o.value} className="flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm font-semibold">
                      <input type="checkbox" className="accent-pink-600" checked={arr.includes(o.value)} onChange={(e) => set(f.name, e.target.checked ? [...arr, o.value] : arr.filter((x) => x !== o.value))} />
                      {o.label}
                    </label>
                  );
                })}
              </div>
            )}
            {f.type === "image" && (
              <div className="flex items-center gap-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {v ? <img src={String(v)} alt="" className="h-16 w-16 rounded-xl object-cover ring-1 ring-brand-100" /> : null}
                <input id={id} className="input" value={String(v ?? "")} onChange={(e) => set(f.name, e.target.value)} placeholder="/illustrations/... ou URL https" />
                <label className="btn-outline btn-sm shrink-0 cursor-pointer">
                  {uploading ? "Enviando..." : "Enviar"}
                  <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={async (e) => { const file = e.target.files?.[0]; if (file) { const url = await upload(file); if (url) set(f.name, url); } e.target.value = ""; }} />
                </label>
              </div>
            )}
            {f.type === "images" && (
              <div className="space-y-2">
                {((v as { url: string; alt: string | null }[]) ?? []).map((img, i, arr) => (
                  <div key={i} className="flex items-center gap-2">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={img.url} alt="" className="h-14 w-14 rounded-xl object-cover ring-1 ring-brand-100" />
                    <input className="input" value={img.alt ?? ""} placeholder="Texto alternativo (acessibilidade)" onChange={(e) => set(f.name, arr.map((x, j) => (j === i ? { ...x, alt: e.target.value } : x)))} aria-label="Texto alternativo" />
                    <button type="button" className="btn-ghost btn-sm" disabled={i === 0} onClick={() => { const c = [...arr]; [c[i - 1], c[i]] = [c[i], c[i - 1]]; set(f.name, c); }} aria-label="Mover para cima">↑</button>
                    <button type="button" className="btn-ghost btn-sm text-red-700" onClick={() => set(f.name, arr.filter((_, j) => j !== i))} aria-label="Remover imagem">✕</button>
                  </div>
                ))}
                {((v as unknown[]) ?? []).length < (f.max ?? 8) && (
                  <label className="btn-outline btn-sm cursor-pointer">
                    {uploading ? "Enviando..." : "+ Adicionar imagem (JPG, PNG ou WEBP até 2 MB)"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" onChange={async (e) => { const file = e.target.files?.[0]; if (file) { const url = await upload(file); if (url) set(f.name, [...((v as unknown[]) ?? []), { url, alt: "" }]); } e.target.value = ""; }} />
                  </label>
                )}
              </div>
            )}
            {f.help && <p className="mt-1 text-xs text-ink-soft">{f.help}</p>}
            {err && <p className="mt-1 text-sm text-red-700">{err}</p>}
          </div>
        );
      })}
      <div className="sm:col-span-2">
        <button className="btn-primary" disabled={busy || uploading}>{busy ? "Salvando..." : submitLabel}</button>
      </div>
    </form>
  );
}
