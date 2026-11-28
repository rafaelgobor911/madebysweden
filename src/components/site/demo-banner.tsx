import { publicEnv } from "@/lib/env/public";

/** Staging and previews: makes clear the content is fictitious. */
export function DemoBanner() {
  if (!publicEnv.NEXT_PUBLIC_DEMO_MODE) return null;
  return (
    <p className="bg-warning-soft px-4 py-2 text-center text-meta font-medium text-warning-foreground">
      Ambiente de testes: os textos, tópicos e anúncios são fictícios.
    </p>
  );
}
