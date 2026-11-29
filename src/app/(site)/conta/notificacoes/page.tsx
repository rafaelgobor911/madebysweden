import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";

import { AccountShell } from "@/components/account/shell";
import { SubmitButton } from "@/components/forum/submit";
import { EmptyState } from "@/components/mbs/bits";
import { buttonVariants } from "@/components/ui/button";
import { formatRelative } from "@/lib/content/format";
import { db } from "@/lib/db/client";
import { listNotifications, NOTIFICATION_LEAD } from "@/lib/forum/notifications";
import { requireMember } from "@/lib/members/session";

import { markAllReadAction } from "../forum-actions";

export const metadata: Metadata = { title: "Notificações", robots: { index: false } };

export default function NotificationsPage() {
  return (
    <AccountShell
      title="Notificações"
      lead="Respostas aos tópicos que você segue, menções e soluções."
      wide
    >
      <Suspense fallback={<div className="min-h-64" />}>
        <Notifications />
      </Suspense>
    </AccountShell>
  );
}

async function Notifications() {
  const { profile } = await requireMember("/conta/notificacoes");
  const items = await listNotifications(db(), profile.id);
  const unread = items.filter((i) => !i.read).length;
  if (!items.length) {
    return (
      <EmptyState
        title="Nada por aqui ainda"
        action={
          <Link href="/forum" className={buttonVariants({ variant: "outline" })}>
            Ir para o fórum
          </Link>
        }
      >
        Siga tópicos e áreas do fórum para ser avisado quando alguém responder.
      </EmptyState>
    );
  }
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-meta text-muted-foreground">
          {unread ? `${unread} ${unread === 1 ? "nova" : "novas"}` : "Tudo lido."}{" "}
          <Link href="/conta/preferencias" className="underline underline-offset-4">
            Escolher o que chega por e-mail
          </Link>
        </p>
        {unread > 0 && (
          <form action={markAllReadAction}>
            <SubmitButton pendingLabel="Marcando…">Marcar todas como lidas</SubmitButton>
          </form>
        )}
      </div>
      <ul>
        {items.map((n) => (
          <li key={n.id} className="border-t border-border">
            <Link
              href={n.path}
              className="grid gap-1 py-4 hover:text-primary sm:grid-cols-[1fr_auto] sm:gap-4"
            >
              <span className="grid gap-1">
                <span>
                  {!n.read && (
                    <span
                      className="mr-2 inline-block size-2.5 bg-primary align-middle"
                      aria-hidden
                    />
                  )}
                  {!n.read && <span className="sr-only">Nova: </span>}
                  <span className={n.read ? "text-muted-foreground" : undefined}>
                    {NOTIFICATION_LEAD[n.kind](n.actor ?? "Alguém")}
                  </span>{" "}
                  <strong>{n.topicTitle}</strong>
                </span>
                {n.excerpt && <span className="text-meta text-muted-foreground">{n.excerpt}</span>}
              </span>
              <span className="text-meta text-muted-foreground">{formatRelative(n.createdAt)}</span>
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
