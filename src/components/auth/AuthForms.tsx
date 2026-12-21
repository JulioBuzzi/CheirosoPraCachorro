"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api, ApiError } from "@/lib/api-client";

/** Só permite redirecionar para caminhos internos (evita open redirect). */
export function safeNext(next: string | null | undefined, fallback = "/conta") {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return fallback;
  return next;
}

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [fields, setFields] = useState<Record<string, string>>({});
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError(null);
    setFields({});
    try {
      await fn();
    } catch (e) {
      if (e instanceof ApiError) {
        setError(e.message);
        setFields(e.fields ?? {});
      } else setError("Algo deu errado. Tente novamente.");
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, fields, run };
}

const FieldError = ({ msg }: { msg?: string }) => (msg ? <p className="mt-1 text-sm text-red-700">{msg}</p> : null);

export function LoginForm({ next }: { next?: string }) {
  const router = useRouter();
  const { busy, error, run } = useSubmit();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          const r = await api<{ isStaff: boolean }>("/api/auth/login", { body: { email, password } });
          router.replace(safeNext(next, r.isStaff ? "/admin" : "/conta"));
          router.refresh();
        });
      }}
    >
      <div>
        <label className="label" htmlFor="email">E-mail</label>
        <input id="email" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
      </div>
      <div>
        <label className="label" htmlFor="password">Senha</label>
        <input id="password" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="current-password" />
      </div>
      {error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Entrando..." : "Entrar"}</button>
      <div className="flex flex-wrap justify-between gap-2 text-sm">
        <Link href="/recuperar-senha" className="link">Esqueci minha senha</Link>
        <Link href={`/cadastro${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="link">Criar conta</Link>
      </div>
    </form>
  );
}

export function RegisterForm({ next }: { next?: string }) {
  const router = useRouter();
  const { busy, error, fields, run } = useSubmit();
  const [f, setF] = useState({ name: "", email: "", phone: "", password: "", confirm: "" });
  const set = (k: keyof typeof f) => (e: React.ChangeEvent<HTMLInputElement>) => setF((x) => ({ ...x, [k]: e.target.value }));
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        if (f.password !== f.confirm) {
          run(async () => {
            throw new ApiError(400, "As senhas não conferem.");
          });
          return;
        }
        run(async () => {
          await api("/api/auth/register", { body: { name: f.name, email: f.email, phone: f.phone, password: f.password } });
          router.replace(safeNext(next, "/conta"));
          router.refresh();
        });
      }}
    >
      <div>
        <label className="label" htmlFor="name">Nome completo</label>
        <input id="name" className="input" value={f.name} onChange={set("name")} required autoComplete="name" maxLength={100} />
        <FieldError msg={fields.name} />
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="remail">E-mail</label>
          <input id="remail" type="email" className="input" value={f.email} onChange={set("email")} required autoComplete="email" />
          <FieldError msg={fields.email} />
        </div>
        <div>
          <label className="label" htmlFor="rphone">Celular / WhatsApp</label>
          <input id="rphone" className="input" value={f.phone} onChange={set("phone")} required inputMode="tel" autoComplete="tel" placeholder="(11) 99999-9999" />
          <FieldError msg={fields.phone} />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label className="label" htmlFor="rpass">Senha</label>
          <input id="rpass" type="password" className="input" value={f.password} onChange={set("password")} required autoComplete="new-password" minLength={8} />
          <FieldError msg={fields.password} />
        </div>
        <div>
          <label className="label" htmlFor="rconfirm">Confirmar senha</label>
          <input id="rconfirm" type="password" className="input" value={f.confirm} onChange={set("confirm")} required autoComplete="new-password" />
        </div>
      </div>
      <p className="text-xs text-ink-soft">Mínimo de 8 caracteres, com letras e números.</p>
      {error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Criando conta..." : "Criar minha conta"}</button>
      <p className="text-center text-sm">
        Já tem conta? <Link href={`/entrar${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="link">Entrar</Link>
      </p>
    </form>
  );
}

export function ForgotForm() {
  const { busy, error, run } = useSubmit();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  if (sent)
    return (
      <p className="rounded-2xl bg-brand-50 p-4 text-ink">
        Se houver uma conta com este e-mail, enviamos um link para redefinir a senha. Confira também a caixa de spam. 💌
      </p>
    );
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await api("/api/auth/forgot", { body: { email } });
          setSent(true);
        });
      }}
    >
      <div>
        <label className="label" htmlFor="femail">E-mail da conta</label>
        <input id="femail" type="email" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required autoComplete="email" />
      </div>
      {error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Enviando..." : "Enviar link"}</button>
    </form>
  );
}

export function ResetForm({ token }: { token: string }) {
  const router = useRouter();
  const { busy, error, fields, run } = useSubmit();
  const [password, setPassword] = useState("");
  const [done, setDone] = useState(false);
  if (done)
    return (
      <div className="space-y-4">
        <p className="rounded-2xl bg-brand-50 p-4">Senha alterada com sucesso! 🎉</p>
        <button className="btn-primary w-full" onClick={() => router.push("/entrar")}>Entrar</button>
      </div>
    );
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        run(async () => {
          await api("/api/auth/reset", { body: { token, password } });
          setDone(true);
        });
      }}
    >
      <div>
        <label className="label" htmlFor="npass">Nova senha</label>
        <input id="npass" type="password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required autoComplete="new-password" minLength={8} />
        <FieldError msg={fields.password} />
      </div>
      {error && <p className="rounded-2xl bg-red-50 p-3 text-sm text-red-800" role="alert">{error}</p>}
      <button className="btn-primary w-full" disabled={busy}>{busy ? "Salvando..." : "Salvar nova senha"}</button>
    </form>
  );
}
