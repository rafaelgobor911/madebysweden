/** Block for pages that a later phase builds. */
export function Placeholder({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-[76rem] flex-1 flex-col justify-center gap-4 px-4 py-20 sm:px-8">
      <h1 className="max-w-3xl text-headline">{title}</h1>
      <p className="max-w-xl text-lead text-muted-foreground">{children}</p>
    </div>
  );
}
