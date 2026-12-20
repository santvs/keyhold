import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

/** The repository's .env (packages/db/src → ../../../.env). */
export const ROOT_ENV = fileURLToPath(new URL('../../../.env', import.meta.url));

/** Load .env into process.env without overriding variables already set. No file, no-op. */
export function loadRootEnv(file: string = ROOT_ENV): void {
  if (!existsSync(file)) return;
  const before = { ...process.env };
  process.loadEnvFile(file);
  for (const [k, v] of Object.entries(before)) process.env[k] = v;
}
