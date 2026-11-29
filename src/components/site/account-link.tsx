import Link from "next/link";

import { currentMember } from "@/lib/members/session";

const desktop =
  "hidden h-11 max-w-48 items-center border-2 border-foreground px-4 text-[0.9375rem] font-bold hover:bg-granite sm:inline-flex";
const menuItem = "flex min-h-12 items-center px-4 font-bold hover:bg-granite";

/** "Entrar", or the member's first name linking to the account area (streamed per request). */
export async function AccountLink({ variant }: { variant: "header" | "menu" }) {
  const member = await currentMember();
  const name = member?.profile?.onboardedAt ? member.profile.displayName.split(" ")[0] : null;
  const href = member ? "/conta" : "/entrar";
  const label = member ? (name ?? "Minha conta") : "Entrar";
  return (
    <Link href={href} className={variant === "header" ? desktop : menuItem}>
      <span className="truncate">{label}</span>
      {member && name && <span className="sr-only">, minha conta</span>}
    </Link>
  );
}

/** What shows while the session is checked: the signed-out version. */
export function AccountLinkFallback({ variant }: { variant: "header" | "menu" }) {
  return (
    <Link href="/entrar" className={variant === "header" ? desktop : menuItem}>
      Entrar
    </Link>
  );
}
