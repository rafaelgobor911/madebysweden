/**
 * What kind of Supabase key a value is, without revealing it: the new keys say it
 * in their prefix (sb_secret_, sb_publishable_), the legacy ones carry their role
 * in the JWT payload, which is not secret. Pure (env checks, backups, tests).
 */
export function supabaseKeyKind(key: string): string {
  const value = key.trim();
  if (value.startsWith("sb_secret_")) return "secret key (sb_secret_)";
  if (value.startsWith("sb_publishable_")) return "publishable key (public)";
  const parts = value.split(".");
  if (parts.length === 3 && parts[1]) {
    try {
      const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8")) as {
        role?: unknown;
      };
      return `legacy key, role "${String(claims.role)}"`;
    } catch {
      // not a JWT after all
    }
  }
  return `unrecognized format (${value.length} characters)`;
}

/** The server-side key: the new secret key or the legacy service_role. */
export const isServiceKey = (key: string) => {
  const kind = supabaseKeyKind(key);
  return kind.startsWith("secret key") || kind === 'legacy key, role "service_role"';
};

/** A key meant for browsers (it can never act as the service key). */
export const isPublicKey = (key: string) => {
  const kind = supabaseKeyKind(key);
  return kind.startsWith("publishable key") || kind === 'legacy key, role "anon"';
};
