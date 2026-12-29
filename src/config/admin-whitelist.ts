/**
 * Whitelist de admins autorizados a usar DevRoleSelector e ferramentas similares.
 *
 * Lista vem de env var `ADMIN_WHITELIST` (comma-separated emails ou UIDs).
 * Mantém secrets fora do git. Local: define em `.env.local`. Prod: define em Vercel env.
 *
 * Vazio = ninguém (DevRoleSelector fica oculto).
 *
 * SEGURANÇA: combinado com checks de role + NODE_ENV no componente.
 */

export function parseAdminWhitelist(raw: string | undefined): string[] {
  return (raw ?? '')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
}

const ADMIN_WHITELIST: string[] = parseAdminWhitelist(process.env.ADMIN_WHITELIST);

export function isWhitelistedAdmin(
  email: string | null | undefined,
  uid?: string | null,
  whitelist: string[] = ADMIN_WHITELIST,
): boolean {
  if (whitelist.length === 0) return false;
  return Boolean((email && whitelist.includes(email)) || (uid && whitelist.includes(uid)));
}
