/** Empty-page block used by the Phase 0 skeleton until each section is built. */
export function Placeholder({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex w-full max-w-6xl flex-1 flex-col justify-center gap-4 px-4 py-16 sm:px-6">
      <h1 className="max-w-3xl text-[clamp(2.25rem,1.6rem+2.4vw,3rem)] leading-[1.1] font-semibold tracking-tight">
        {title}
      </h1>
      <p className="max-w-xl text-lg text-muted-foreground">{children}</p>
    </div>
  );
}
