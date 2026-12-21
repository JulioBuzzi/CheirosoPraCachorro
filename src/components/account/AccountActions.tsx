"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import { useToast } from "../Toast";

export function LogoutButton() {
  const router = useRouter();
  return (
    <button
      type="button"
      className="rounded-2xl px-4 py-2.5 text-left font-semibold text-ink-soft hover:bg-red-50 hover:text-red-700"
      onClick={async () => {
        await api("/api/auth/logout", { method: "POST" }).catch(() => {});
        router.replace("/");
        router.refresh();
      }}
    >
      Sair
    </button>
  );
}

export function ConfirmAction({ url, label, confirmText, className = "btn-outline btn-sm", success }: { url: string; label: string; confirmText: string; className?: string; success: string }) {
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  return (
    <button
      type="button"
      className={className}
      disabled={busy}
      onClick={async () => {
        if (!window.confirm(confirmText)) return;
        setBusy(true);
        try {
          await api(url, { method: "POST" });
          toast(success);
          router.refresh();
        } catch (e) {
          toast(e instanceof Error ? e.message : "Erro", "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      {busy ? "Aguarde..." : label}
    </button>
  );
}

type Profile = { name: string; phone: string; cep: string; street: string; number: string; complement: string; district: string; city: string; state: string };

export function ProfileForm({ profile, email }: { profile: Profile; email: string }) {
  const [f, setF] = useState(profile);
  const [busy, setBusy] = useState(false);
  const [fields, setFields] = useState<Record<string, string>>({});
  const toast = useToast();
  const router = useRouter();
  const set = (k: keyof Profile) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  const input = (k: keyof Profile, label: string, extra: React.InputHTMLAttributes<HTMLInputElement> = {}, span = "") => (
    <div className={span}>
      <label className="label" htmlFor={`p-${k}`}>{label}</label>
      <input id={`p-${k}`} className="input" value={f[k]} onChange={set(k)} {...extra} />
      {fields[k] && <p className="mt-1 text-sm text-red-700">{fields[k]}</p>}
    </div>
  );
  return (
    <form
      className="card space-y-4 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setFields({});
        try {
          await api("/api/account", { method: "PATCH", body: f });
          toast("Dados atualizados!");
          router.refresh();
        } catch (err) {
          if (err instanceof ApiError) setFields(err.fields ?? {});
          toast(err instanceof Error ? err.message : "Erro", "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="font-display text-xl font-bold">Dados pessoais</h2>
      <p className="text-sm text-ink-soft">E-mail: <strong>{email}</strong></p>
      <div className="grid gap-4 sm:grid-cols-2">
        {input("name", "Nome", { autoComplete: "name", required: true })}
        {input("phone", "Celular / WhatsApp", { autoComplete: "tel", inputMode: "tel", required: true })}
      </div>
      <h3 className="pt-2 font-display text-lg font-bold">Endereço de entrega (opcional)</h3>
      <div className="grid gap-4 sm:grid-cols-6">
        {input("cep", "CEP", { inputMode: "numeric", maxLength: 9 }, "sm:col-span-2")}
        {input("street", "Rua", {}, "sm:col-span-4")}
        {input("number", "Número", {}, "sm:col-span-2")}
        {input("complement", "Complemento", {}, "sm:col-span-4")}
        {input("district", "Bairro", {}, "sm:col-span-2")}
        {input("city", "Cidade", {}, "sm:col-span-3")}
        {input("state", "UF", { maxLength: 2 }, "sm:col-span-1")}
      </div>
      <button className="btn-primary" disabled={busy}>{busy ? "Salvando..." : "Salvar dados"}</button>
    </form>
  );
}

export function PasswordForm() {
  const [f, setF] = useState({ currentPassword: "", newPassword: "" });
  const [busy, setBusy] = useState(false);
  const toast = useToast();
  return (
    <form
      className="card space-y-4 p-6"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        try {
          await api("/api/account/password", { body: f });
          toast("Senha alterada! Outras sessões foram encerradas.");
          setF({ currentPassword: "", newPassword: "" });
        } catch (err) {
          toast(err instanceof Error ? err.message : "Erro", "error");
        } finally {
          setBusy(false);
        }
      }}
    >
      <h2 className="font-display text-xl font-bold">Alterar senha</h2>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="cp">Senha atual</label>
          <input id="cp" type="password" className="input" value={f.currentPassword} onChange={(e) => setF({ ...f, currentPassword: e.target.value })} autoComplete="current-password" required />
        </div>
        <div>
          <label className="label" htmlFor="np">Nova senha</label>
          <input id="np" type="password" className="input" value={f.newPassword} onChange={(e) => setF({ ...f, newPassword: e.target.value })} autoComplete="new-password" required minLength={8} />
        </div>
      </div>
      <button className="btn-secondary" disabled={busy}>{busy ? "Salvando..." : "Alterar senha"}</button>
    </form>
  );
}
