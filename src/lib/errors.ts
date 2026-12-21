export class HttpError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export const badRequest = (msg: string, code?: string) => new HttpError(400, msg, code);
export const unauthorized = (msg = "Faça login para continuar.") => new HttpError(401, msg, "UNAUTHORIZED");
export const forbidden = (msg = "Você não tem permissão para esta ação.") => new HttpError(403, msg, "FORBIDDEN");
export const notFound = (msg = "Não encontrado.") => new HttpError(404, msg, "NOT_FOUND");
export const conflict = (msg: string, code?: string) => new HttpError(409, msg, code);
export const tooMany = (msg = "Muitas tentativas. Aguarde alguns minutos e tente novamente.") =>
  new HttpError(429, msg, "RATE_LIMITED");
