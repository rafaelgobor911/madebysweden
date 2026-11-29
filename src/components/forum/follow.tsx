import { Bell, BellOff } from "lucide-react";

import { followAction } from "@/app/(site)/forum/actions";

import { SubmitButton } from "./submit";

export function FollowTopicButton({
  topicId,
  following,
  path,
}: {
  topicId: string;
  following: boolean;
  path: string;
}) {
  return (
    <form action={followAction}>
      <input type="hidden" name="topicId" value={topicId} />
      <input type="hidden" name="on" value={following ? "0" : "1"} />
      <input type="hidden" name="path" value={path} />
      <SubmitButton pressed={following} pendingLabel="Salvando…">
        {following ? <BellOff aria-hidden /> : <Bell aria-hidden />}
        {following ? "Deixar de seguir" : "Seguir tópico"}
      </SubmitButton>
    </form>
  );
}

export function FollowCategoryButton({
  categoryId,
  following,
  path,
}: {
  categoryId: string;
  following: boolean;
  path: string;
}) {
  return (
    <form action={followAction}>
      <input type="hidden" name="categoryId" value={categoryId} />
      <input type="hidden" name="on" value={following ? "0" : "1"} />
      <input type="hidden" name="path" value={path} />
      <SubmitButton pressed={following} pendingLabel="Salvando…">
        {following ? <BellOff aria-hidden /> : <Bell aria-hidden />}
        {following ? "Deixar de seguir a área" : "Seguir a área"}
      </SubmitButton>
    </form>
  );
}
