import { Analytics } from "@/components/analytics/analytics";
import { DemoBanner } from "@/components/site/demo-banner";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";
import { CONSENT_PREPAINT } from "@/lib/analytics/consent";
import { publicEnv } from "@/lib/env/public";

/** Chrome of the public site. Exploration pages (/direcoes) bring their own. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      <DemoBanner />
      <SiteHeader />
      <main id="conteudo" className="flex flex-1 flex-col">
        {children}
      </main>
      <SiteFooter />
      {publicEnv.NEXT_PUBLIC_GA_MEASUREMENT_ID && (
        <>
          <script dangerouslySetInnerHTML={{ __html: CONSENT_PREPAINT }} />
          <Analytics gaId={publicEnv.NEXT_PUBLIC_GA_MEASUREMENT_ID} />
        </>
      )}
    </>
  );
}
