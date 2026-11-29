import { CircleCheck, Pencil, Quote, ThumbsUp, Trash2, Wrench } from "lucide-react";
import Link from "next/link";

import { deleteReplyAction, reactAction, solutionAction } from "@/app/(site)/forum/actions";
import { buttonVariants } from "@/components/ui/button";

import { SubmitButton } from "./submit";

const GHOST = "h-11 px-3 font-semibold";

/** "Curtir" and "Útil": buttons for members, plain counts for visitors and the author. */
export function Reactions({
  target,
  likes,
  useful,
  reacted,
  canReact,
  path,
}: {
  target: { kind: "topic" | "post"; id: string };
  likes: number;
  useful: number;
  reacted: { like: boolean; useful: boolean };
  canReact: boolean;
  path: string;
}) {
  const items = [
    { kind: "like" as const, label: "Curtir", count: likes, icon: ThumbsUp, active: reacted.like },
    { kind: "useful" as const, label: "Útil", count: useful, icon: Wrench, active: reacted.useful },
  ];
  if (!canReact) {
    return (
      <p className="flex gap-4 px-1 text-meta text-muted-foreground tabular-nums">
        {items.map((i) => (
          <span key={i.kind} className="inline-flex items-center gap-1.5">
            <i.icon className="size-4" aria-hidden />
            {i.count}{" "}
            <span className="sr-only">{i.kind === "like" ? "curtidas" : "marcações de útil"}</span>
          </span>
        ))}
      </p>
    );
  }
  return (
    <>
      {items.map((i) => (
        <form key={i.kind} action={reactAction}>
          <input type="hidden" name="targetKind" value={target.kind} />
          <input type="hidden" name="targetId" value={target.id} />
          <input type="hidden" name="reaction" value={i.kind} />
          <input type="hidden" name="path" value={path} />
          <SubmitButton
            variant="ghost"
            pressed={i.active}
            className={GHOST}
            label={`${i.label} (${i.count})`}
          >
            <i.icon className={i.active ? "fill-current" : undefined} aria-hidden />
            {i.label}
            <span className="tabular-nums">{i.count}</span>
          </SubmitButton>
        </form>
      ))}
    </>
  );
}

export function QuoteLink({ path, postId }: { path: string; postId: string }) {
  return (
    <Link
      href={`${path}?citar=${postId}#responder`}
      scroll={false}
      className={buttonVariants({ variant: "ghost", className: GHOST })}
    >
      <Quote aria-hidden />
      Citar
    </Link>
  );
}

export function EditLink({ href }: { href: string }) {
  return (
    <Link href={href} className={buttonVariants({ variant: "ghost", className: GHOST })}>
      <Pencil aria-hidden />
      Editar
    </Link>
  );
}

export function DeleteReply({ postId, path }: { postId: string; path: string }) {
  return (
    <form action={deleteReplyAction}>
      <input type="hidden" name="postId" value={postId} />
      <input type="hidden" name="path" value={path} />
      <SubmitButton
        variant="ghost"
        className={GHOST}
        confirm="Apagar esta resposta? Ela some do tópico."
        pendingLabel="Apagando…"
      >
        <Trash2 aria-hidden />
        Apagar
      </SubmitButton>
    </form>
  );
}

export function SolutionButton({
  topicId,
  postId,
  active,
  path,
}: {
  topicId: string;
  postId: string;
  active: boolean;
  path: string;
}) {
  return (
    <form action={solutionAction}>
      <input type="hidden" name="topicId" value={topicId} />
      <input type="hidden" name="postId" value={active ? "" : postId} />
      <input type="hidden" name="path" value={path} />
      <SubmitButton variant="ghost" className={GHOST} pressed={active} pendingLabel="Salvando…">
        <CircleCheck aria-hidden />
        {active ? "Desmarcar solução" : "Marcar como solução"}
      </SubmitButton>
    </form>
  );
}
