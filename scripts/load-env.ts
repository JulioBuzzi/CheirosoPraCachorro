/**
 * Carrega o arquivo .env para scripts de linha de comando (o Next.js e o Prisma CLI
 * já fazem isso sozinhos, mas scripts rodados com tsx não).
 * Variáveis já definidas no ambiente têm prioridade. Sem .env (ex.: CI/Vercel), não faz nada.
 */
import { existsSync } from "node:fs";

if (existsSync(".env")) process.loadEnvFile(".env");
