/**
 * Utilitários de data no fuso America/Sao_Paulo.
 * O Brasil não adota horário de verão desde 2019, então o deslocamento é fixo em -03:00.
 * Mantemos isso isolado aqui para facilitar ajuste caso a regra mude.
 */
export const TZ = "America/Sao_Paulo";
export const TZ_OFFSET = "-03:00";

/** "2026-12-21" + "09:30" → Date (UTC) correspondente ao horário de Brasília. */
export function spDateTime(date: string, time: string): Date {
  return new Date(`${date}T${time}:00${TZ_OFFSET}`);
}

/** Data (YYYY-MM-DD) no fuso de São Paulo. */
export function spDateString(d: Date): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(d);
}

/** Dia da semana (0=domingo) de uma data de calendário YYYY-MM-DD. */
export function weekdayOf(date: string): number {
  return new Date(`${date}T12:00:00Z`).getUTCDay();
}

export function minutesOf(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

export function timeOf(minutes: number): string {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}

export function formatDateTime(d: Date): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, dateStyle: "short", timeStyle: "short" }).format(d);
}

export function formatDate(d: Date): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, dateStyle: "long" }).format(d);
}

export function formatTime(d: Date): string {
  return new Intl.DateTimeFormat("pt-BR", { timeZone: TZ, hour: "2-digit", minute: "2-digit" }).format(d);
}
