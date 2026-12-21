import { describe, expect, it } from "vitest";
import { NextRequest } from "next/server";
import { prisma } from "@/lib/db";
import { can, assertCan, PERMISSIONS } from "@/server/auth/permissions";
import { isSameOriginRequest, proxy, buildCsp } from "@/proxy";
import { detectImageType } from "@/server/storage";
import { updateUserAccess } from "@/server/admin";
import { createStaffUser } from "@/server/users";
import { updateSettings, getSettings } from "@/server/settings";
import { hit } from "@/server/ratelimit";
import { logger } from "@/lib/logger";
import { safeNext } from "@/components/auth/AuthForms";
import { makeUser } from "./factories";

describe("permissões por função", () => {
  it("cliente não tem nenhuma permissão administrativa", () => {
    for (const p of Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[]) expect(can("CUSTOMER", p)).toBe(false);
  });
  it("funcionário opera a loja mas não acessa configurações críticas", () => {
    for (const p of ["orders:write", "appointments:write", "products:write", "stock:write"] as const) expect(can("STAFF", p)).toBe(true);
    for (const p of ["settings:write", "users:manage", "prices:write", "coupons:write", "shipping:write", "payments:view"] as const) expect(can("STAFF", p)).toBe(false);
  });
  it("administrador tem todas", () => {
    for (const p of Object.keys(PERMISSIONS) as (keyof typeof PERMISSIONS)[]) expect(can("ADMIN", p)).toBe(true);
  });
  it("assertCan: 401 sem login e 403 sem permissão", () => {
    expect(() => assertCan(null, "orders:view")).toThrow(expect.objectContaining({ status: 401 }));
    expect(() => assertCan({ role: "STAFF" }, "settings:write")).toThrow(expect.objectContaining({ status: 403 }));
  });
  it("mantém ao menos um administrador e impede auto-rebaixamento", async () => {
    const admin = await makeUser("ADMIN");
    await expect(updateUserAccess(admin.id, { role: "STAFF" }, admin.id)).rejects.toMatchObject({ status: 400 });
    const other = await makeUser("ADMIN");
    await expect(updateUserAccess(admin.id, { role: "STAFF" }, admin.id)).rejects.toMatchObject({ status: 400 });
    const r = await updateUserAccess(other.id, { active: false }, admin.id);
    expect(r.active).toBe(false);
  });
  it("criação de usuário interno valida dados e não duplica e-mail", async () => {
    const u = await createStaffUser({ name: "Func", email: "f@t.com", password: "senha1234", role: "STAFF" });
    expect(u.role).toBe("STAFF");
    await expect(createStaffUser({ name: "Func", email: "f@t.com", password: "senha1234", role: "STAFF" })).rejects.toMatchObject({ status: 409 });
    await expect(createStaffUser({ name: "X", email: "g@t.com", password: "senha1234", role: "ROOT" })).rejects.toThrow();
  });
});

describe("proxy: proteção de rotas, CSRF e headers", () => {
  const req = (path: string, init: { method?: string; headers?: Record<string, string>; cookie?: string } = {}) => {
    const r = new NextRequest(`http://localhost:3000${path}`, { method: init.method ?? "GET", headers: init.headers });
    if (init.cookie) r.cookies.set("cpc_session", init.cookie);
    return r;
  };
  it("redireciona /admin e /conta para login sem sessão", () => {
    for (const p of ["/admin", "/admin/pedidos", "/conta/pedidos"]) {
      const res = proxy(req(p));
      expect(res.status).toBe(307);
      expect(res.headers.get("location")).toContain("/entrar?next=");
    }
  });
  it("bloqueia POST na API vindo de outra origem e libera a mesma origem e o webhook", () => {
    expect(proxy(req("/api/cart/items", { method: "POST", headers: { origin: "https://evil.com" } })).status).toBe(403);
    expect(proxy(req("/api/cart/items", { method: "POST" })).status).toBe(403);
    expect(proxy(req("/api/cart/items", { method: "POST", headers: { origin: "http://localhost:3000" } })).status).toBe(200);
    expect(proxy(req("/api/webhooks/mercadopago", { method: "POST" })).status).toBe(200);
    expect(isSameOriginRequest(req("/api/x", { method: "POST", headers: { "sec-fetch-site": "same-origin" } }))).toBe(true);
  });
  it("aplica CSP com nonce e headers de segurança", () => {
    const res = proxy(req("/"));
    const csp = res.headers.get("content-security-policy")!;
    expect(csp).toMatch(/script-src 'self' 'nonce-[^']+'/);
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("object-src 'none'");
    expect(res.headers.get("x-frame-options")).toBe("DENY");
    expect(res.headers.get("x-content-type-options")).toBe("nosniff");
    expect(buildCsp("a")).not.toBe(buildCsp("b"));
  });
  it("redirecionamento pós-login só aceita caminhos internos (open redirect)", () => {
    expect(safeNext("https://evil.com")).toBe("/conta");
    expect(safeNext("//evil.com")).toBe("/conta");
    expect(safeNext("/\\evil.com")).toBe("/conta");
    expect(safeNext("/checkout?entrega=PICKUP")).toBe("/checkout?entrega=PICKUP");
  });
});

describe("uploads, configurações, logs e rate limit", () => {
  it("detecta o tipo real da imagem pelo conteúdo", () => {
    expect(detectImageType(Buffer.from([0xff, 0xd8, 0xff, 0xe0]))).toBe("jpg");
    expect(detectImageType(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe("png");
    expect(detectImageType(Buffer.from("RIFF0000WEBP"))).toBe("webp");
    expect(detectImageType(Buffer.from("<svg onload=alert(1)>"))).toBeNull();
    expect(detectImageType(Buffer.from("<?php echo 1; ?>"))).toBeNull();
  });
  it("valida configurações (WhatsApp só dígitos com DDI)", async () => {
    await expect(updateSettings({ whatsappNumber: "abc" })).rejects.toThrow();
    await updateSettings({ whatsappNumber: "5511999998888", slotCapacity: 2 });
    const s = await getSettings();
    expect(s.whatsappNumber).toBe("5511999998888");
    expect(s.slotCapacity).toBe(2);
  });
  it("logs removem dados sensíveis", () => {
    const r = logger.redact({ email: "a@b.com", password: "x", nested: { accessToken: "y", cardNumber: "z" } }) as Record<string, unknown>;
    expect(r.password).toBe("[REDACTED]");
    expect((r.nested as Record<string, unknown>).accessToken).toBe("[REDACTED]");
    expect((r.nested as Record<string, unknown>).cardNumber).toBe("[REDACTED]");
  });
  it("rate limit persistido conta corretamente sob concorrência", async () => {
    const results = await Promise.all(Array.from({ length: 10 }, () => hit("t:conc", 5, 60)));
    expect(results.filter((r) => r.allowed)).toHaveLength(5);
    expect(await prisma.rateLimit.findUnique({ where: { key: "t:conc" } })).toMatchObject({ count: 10 });
  });
});
