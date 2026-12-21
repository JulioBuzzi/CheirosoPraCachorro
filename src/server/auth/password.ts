import { hash, verify } from "@node-rs/argon2";

const ARGON2ID = 2; // Algorithm.Argon2id (enum const não pode ser importado com isolatedModules)

// Parâmetros recomendados pela OWASP para Argon2id (m=19 MiB, t=2, p=1).
const OPTIONS = { algorithm: ARGON2ID, memoryCost: 19456, timeCost: 2, parallelism: 1 };

export function hashPassword(password: string): Promise<string> {
  return hash(password, OPTIONS);
}

export async function verifyPassword(hashValue: string, password: string): Promise<boolean> {
  try {
    return await verify(hashValue, password);
  } catch {
    return false;
  }
}

// Hash fixo usado para equalizar o tempo de resposta quando o e-mail não existe.
let dummyHash: Promise<string> | null = null;
export function dummyVerify(password: string) {
  dummyHash ??= hashPassword("senha-ficticia-para-tempo-constante");
  return dummyHash.then((h) => verifyPassword(h, password));
}
