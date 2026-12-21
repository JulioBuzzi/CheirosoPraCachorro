import { z } from "zod";

/**
 * Variáveis de ambiente validadas. Segredos são lidos somente no servidor:
 * nenhum deles usa o prefixo NEXT_PUBLIC_.
 */
const schema = z.object({
  DATABASE_URL: z.string().min(1),
  APP_URL: z.string().url().default("http://localhost:3000"),
  APP_ENV: z.enum(["development", "test", "staging", "production"]).default("development"),
  MERCADOPAGO_MODE: z.enum(["test", "production"]).default("test"),
  MERCADOPAGO_TEST_ACCESS_TOKEN: z.string().optional(),
  MERCADOPAGO_PROD_ACCESS_TOKEN: z.string().optional(),
  MERCADOPAGO_WEBHOOK_SECRET: z.string().optional(),
  MERCADOPAGO_STATEMENT_DESCRIPTOR: z.string().max(13).optional(),
  CRON_SECRET: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  MAIL_FROM: z.string().optional(),
  SUPABASE_URL: z.string().url().optional(),
  SUPABASE_SERVICE_ROLE_KEY: z.string().optional(),
  SUPABASE_STORAGE_BUCKET: z.string().default("produtos"),
});

export type Env = z.infer<typeof schema>;

let cached: Env | null = null;

export function env(): Env {
  if (cached) return cached;
  // Variáveis vazias (ex.: SUPABASE_URL="" copiado do .env.example) contam como não definidas.
  const raw = Object.fromEntries(Object.entries(process.env).filter(([, v]) => v !== undefined && v.trim() !== ""));
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const fields = parsed.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ");
    throw new Error(`Configuração de ambiente inválida: ${fields}`);
  }
  const e = parsed.data;
  if (e.APP_ENV === "production") {
    if (e.MERCADOPAGO_MODE !== "production") {
      throw new Error("APP_ENV=production exige MERCADOPAGO_MODE=production (não publique com credenciais de teste).");
    }
    if (!e.APP_URL.startsWith("https://")) throw new Error("APP_URL deve usar HTTPS em produção.");
  }
  cached = e;
  return e;
}

export function isProduction() {
  return process.env.NODE_ENV === "production";
}

/** Apenas para testes. */
export function resetEnvCache() {
  cached = null;
}
