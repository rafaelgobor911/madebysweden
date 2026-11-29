/**
 * What the account flows need from a login provider (D-73). Two implementations:
 * Supabase Auth (staging and production; logins shared with Buy My Volvo) and a
 * local stand-in (development, tests, CI). The MBS writes and sends its own
 * account e-mails in both: the provider only creates the one-time link tokens,
 * so the shared Supabase project's e-mail templates (Buy My Volvo's) are never
 * used or changed (D-72).
 */

export interface AuthUser {
  id: string;
  email: string;
}

export type LinkType = "signup" | "magiclink" | "recovery";

export type CreateLoginResult =
  | { ok: true; userId: string; tokenHash: string }
  | { ok: false; reason: "exists" | "weak" | "failed" };

export type PasswordLoginResult =
  { ok: true } | { ok: false; reason: "invalid" | "unconfirmed" | "failed" };

export interface AuthBackend {
  kind: "supabase" | "local";
  /** The signed-in login (validated with the provider), or null. */
  currentUser(): Promise<AuthUser | null>;
  /** A new login with a password, unconfirmed; returns the token for the confirmation link. */
  createLogin(email: string, password: string): Promise<CreateLoginResult>;
  /** A one-time link token for an existing login (null when there is none). */
  linkToken(email: string, type: "magiclink" | "recovery"): Promise<string | null>;
  /** Consumes a link token and starts the session; null when the link is invalid or used. */
  verify(tokenHash: string, type: LinkType): Promise<AuthUser | null>;
  signInWithPassword(email: string, password: string): Promise<PasswordLoginResult>;
  /** Changes the signed-in login's password. */
  updatePassword(password: string): Promise<boolean>;
  signOut(): Promise<void>;
  /** Google sign-in URL (Supabase only, when enabled). */
  googleUrl(next: string): Promise<string | null>;
  /** Finishes a Google sign-in (the `?code=` of the callback); Supabase only. */
  exchangeCode(code: string): Promise<AuthUser | null>;
}

/** Same rule on both providers (Supabase's own minimum is lower). */
export const PASSWORD_MIN = 8;
export const PASSWORD_MAX = 72;
