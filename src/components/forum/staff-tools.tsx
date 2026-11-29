import { staffAction } from "@/app/(site)/forum/actions";
import { NativeSelect } from "@/components/ui/input";
import type { SectionWithCategories } from "@/lib/forum/queries";

import { SubmitButton } from "./submit";

function Op({
  topicId,
  path,
  op,
  label,
  confirm,
}: {
  topicId: string;
  path: string;
  op: string;
  label: string;
  confirm?: string;
}) {
  return (
    <form action={staffAction}>
      <input type="hidden" name="topicId" value={topicId} />
      <input type="hidden" name="op" value={op} />
      <input type="hidden" name="path" value={path} />
      <SubmitButton
        confirm={confirm}
        pendingLabel="Salvando…"
        variant={op === "hide" ? "destructive" : "outline"}
      >
        {label}
      </SubmitButton>
    </form>
  );
}

/** Team tools on a topic (pin, close, move, hide). Recorded in the audit log. */
export function StaffTools({
  topicId,
  path,
  pinned,
  closed,
  categoryId,
  sections,
}: {
  topicId: string;
  path: string;
  pinned: boolean;
  closed: boolean;
  categoryId: string;
  sections: SectionWithCategories[];
}) {
  return (
    <section
      aria-labelledby="h-equipe"
      className="grid gap-3 border-2 border-dashed border-border p-4"
    >
      <h2 id="h-equipe" className="text-label font-bold text-muted-foreground uppercase">
        Ferramentas da equipe
      </h2>
      <div className="flex flex-wrap items-end gap-2">
        <Op
          topicId={topicId}
          path={path}
          op={pinned ? "unpin" : "pin"}
          label={pinned ? "Desafixar" : "Fixar"}
        />
        <Op
          topicId={topicId}
          path={path}
          op={closed ? "open" : "close"}
          label={closed ? "Reabrir" : "Fechar"}
        />
        <Op
          topicId={topicId}
          path={path}
          op="hide"
          label="Ocultar"
          confirm="Ocultar este tópico? Ele some do fórum para todos."
        />
        <form action={staffAction} className="flex flex-wrap items-end gap-2">
          <input type="hidden" name="topicId" value={topicId} />
          <input type="hidden" name="op" value="move" />
          <input type="hidden" name="path" value={path} />
          <div className="grid gap-1.5">
            <label htmlFor="mover-para" className="text-sm font-bold">
              Mover para
            </label>
            <NativeSelect
              id="mover-para"
              name="categoryId"
              defaultValue={categoryId}
              className="w-auto"
            >
              {sections.map((s) => (
                <optgroup key={s.id} label={s.name}>
                  {s.categories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                </optgroup>
              ))}
            </NativeSelect>
          </div>
          <SubmitButton pendingLabel="Movendo…">Mover</SubmitButton>
        </form>
      </div>
    </section>
  );
}
