import Link from "next/link";

import { db } from "@/lib/db/client";
import { unreadCount } from "@/lib/forum/notifications";
import { currentMember } from "@/lib/members/session";

const desktop =
  "hidden h-11 max-w-48 items-center border-2 border-foreground px-4 text-[0.9375rem] font-bold hover:bg-granite sm:inline-flex";
const menuItem = "flex min-h-12 items-center px-4 font-bold hover:bg-granite";

/**
 * "Entrar", or the member's first name linking to the account area, with the
 * number of unread notifications (streamed per request).
 */
export async function AccountLink({ variant }: { variant: "header" | "menu" }) {
  const member = await currentMember();
  const onboarded = member?.profile?.onboardedAt ? member.profile : null;
  const name = onboarded ? onboarded.displayName.split(" ")[0] : null;
  const unread = onboarded ? await unreadCount(db(), onboarded.id) : 0;
  const href = !member ? "/entrar" : unread ? "/conta/notificacoes" : "/conta";
  const label = member ? (name ?? "Minha conta") : "Entrar";
  return (
    <Link href={href} className={variant === "header" ? desktop : menuItem}>
      <span className="truncate">{label}</span>
      {unread > 0 && (
        <span className="ml-2 inline-flex min-w-6 items-center justify-center bg-primary px-1.5 text-[0.8125rem] leading-6 text-primary-foreground tabular-nums">
          {" "}
          {unread > 99 ? "99+" : unread}
          <span className="sr-only">
            {" "}
            {unread === 1 ? "notificação nova" : "notificações novas"}
          </span>
        </span>
      )}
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
