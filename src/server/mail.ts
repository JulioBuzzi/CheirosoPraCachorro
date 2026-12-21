import { env, isProduction } from "@/lib/env";
import { logger } from "@/lib/logger";

/**
 * Envio de e-mail transacional via API HTTP do Resend (https://resend.com).
 * Sem RESEND_API_KEY:
 *  - em desenvolvimento o link é exibido no console do servidor;
 *  - em produção nada é enviado e um alerta é registrado (sem o conteúdo).
 */
export async function sendMail(msg: { to: string; subject: string; text: string; devLink?: string }) {
  const { RESEND_API_KEY, MAIL_FROM } = env();
  if (!RESEND_API_KEY || !MAIL_FROM) {
    if (!isProduction() && process.env.NODE_ENV !== "test") {
      console.log(`\n[DEV] E-mail para ${msg.to}: ${msg.subject}\n${msg.devLink ?? msg.text}\n`);
    } else if (isProduction()) {
      logger.warn("mail_not_configured", { subject: msg.subject });
    }
    return false;
  }
  const res = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ from: MAIL_FROM, to: [msg.to], subject: msg.subject, text: msg.text }),
  });
  if (!res.ok) {
    logger.error("mail_send_failed", { status: res.status, subject: msg.subject });
    return false;
  }
  return true;
}
