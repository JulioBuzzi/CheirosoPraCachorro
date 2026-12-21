import { z } from "zod";

/** Remove caracteres de controle e espaços extras. React já escapa o HTML na renderização. */
export const cleanText = (max: number) =>
  z
    .string()
    .transform((s) => s.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "").trim())
    .pipe(z.string().max(max));

export const requiredText = (max: number, label = "Campo") =>
  cleanText(max).pipe(z.string().min(1, `${label} é obrigatório`));

export const optionalText = (max: number) =>
  z
    .union([cleanText(max), z.null()])
    .optional()
    .transform((v) => (v ? v : null));

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(160)
  .pipe(z.email("E-mail inválido"));

export const passwordSchema = z
  .string()
  .min(8, "A senha precisa ter pelo menos 8 caracteres")
  .max(128, "Senha muito longa")
  .refine((p) => /[A-Za-z]/.test(p) && /\d/.test(p), "Use letras e números na senha");

export const phoneSchema = z
  .string()
  .transform((s) => s.replace(/\D/g, ""))
  .pipe(z.string().min(10, "Telefone inválido").max(13, "Telefone inválido"));

export const cepSchema = z
  .string()
  .transform((s) => s.replace(/\D/g, ""))
  .pipe(z.string().length(8, "CEP inválido"));

export const idSchema = z.string().min(1).max(40).regex(/^[a-z0-9]+$/i, "ID inválido");

export const centsSchema = z.number().int().min(0).max(100_000_000);

export const slugSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(80)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/, "Use apenas letras minúsculas, números e hífens");

export const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Data inválida");
export const timeSchema = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Horário inválido");

/** URL de imagem: caminho local (/...) ou https. */
export const imageUrlSchema = z
  .string()
  .trim()
  .max(500)
  .refine((u) => /^\/[\w\-./]+$/.test(u) || /^https:\/\/[^\s"'<>]+$/.test(u), "URL de imagem inválida");
