import "server-only";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { env, isProduction } from "@/lib/env";
import { badRequest, HttpError } from "@/lib/errors";
import { randomToken } from "@/lib/crypto";
import { logger } from "@/lib/logger";

export const MAX_UPLOAD_BYTES = 2 * 1024 * 1024; // 2 MB

/** Detecta o tipo real pelo conteúdo (assinatura), nunca pela extensão ou content-type enviados. */
export function detectImageType(buf: Buffer): "jpg" | "png" | "webp" | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return "jpg";
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) return "png";
  if (buf.length >= 12 && buf.subarray(0, 4).toString("ascii") === "RIFF" && buf.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  return null;
}

const MIME = { jpg: "image/jpeg", png: "image/png", webp: "image/webp" } as const;

/**
 * Armazena uma imagem validada. Em produção usa o Supabase Storage (bucket público
 * somente leitura); em desenvolvimento, sem Supabase configurado, grava em public/uploads.
 * SVG não é aceito (pode conter scripts).
 */
export async function storeImage(file: File): Promise<string> {
  if (file.size > MAX_UPLOAD_BYTES) throw new HttpError(413, "Imagem muito grande (máximo 2 MB).");
  const buf = Buffer.from(await file.arrayBuffer());
  if (buf.length > MAX_UPLOAD_BYTES) throw new HttpError(413, "Imagem muito grande (máximo 2 MB).");
  const type = detectImageType(buf);
  if (!type) throw badRequest("Formato não suportado. Envie JPG, PNG ou WEBP.");
  const name = `${new Date().toISOString().slice(0, 7)}/${randomToken(12)}.${type}`;
  const e = env();
  if (e.SUPABASE_URL && e.SUPABASE_SERVICE_ROLE_KEY) {
    const base = e.SUPABASE_URL.replace(/\/+$/, "");
    const key = e.SUPABASE_SERVICE_ROLE_KEY;
    const res = await fetch(`${base}/storage/v1/object/${e.SUPABASE_STORAGE_BUCKET}/${name}`, {
      method: "POST",
      // `apikey` + `Authorization`: funciona tanto com a service_role (JWT) quanto com a nova "secret key" (sb_secret_...).
      headers: { apikey: key, Authorization: `Bearer ${key}`, "Content-Type": MIME[type], "x-upsert": "false" },
      body: new Uint8Array(buf),
    });
    if (!res.ok) {
      const detail = (await res.text().catch(() => "")).slice(0, 200);
      logger.warn("storage_upload_failed", { status: res.status, bucket: e.SUPABASE_STORAGE_BUCKET, detail });
      const hint =
        res.status === 401 || res.status === 403
          ? "a chave SUPABASE_SERVICE_ROLE_KEY foi recusada"
          : /bucket/i.test(detail) || res.status === 404
            ? `o bucket "${e.SUPABASE_STORAGE_BUCKET}" não existe no Supabase`
            : `o Supabase respondeu ${res.status}`;
      throw new HttpError(502, `Falha ao enviar a imagem: ${hint}.`);
    }
    return `${base}/storage/v1/object/public/${e.SUPABASE_STORAGE_BUCKET}/${name}`;
  }
  if (isProduction()) throw new HttpError(503, "Armazenamento de imagens não configurado (defina SUPABASE_URL e SUPABASE_SERVICE_ROLE_KEY).");
  const dir = path.join(process.cwd(), "public", "uploads", path.dirname(name));
  await mkdir(dir, { recursive: true });
  await writeFile(path.join(process.cwd(), "public", "uploads", name), buf);
  return `/uploads/${name}`;
}
