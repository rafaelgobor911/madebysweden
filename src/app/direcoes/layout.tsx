import { Albert_Sans, Hanken_Grotesk } from "next/font/google";

import "./direcoes.css";

// Phase 1 candidates (plan, section 3): free Google Fonts, served from this site by next/font.
const hanken = Hanken_Grotesk({ variable: "--font-hanken", subsets: ["latin"] });
const albert = Albert_Sans({ variable: "--font-albert", subsets: ["latin"] });

/** Exploration pages for the Phase 1 visual directions. Removed once Rafa picks one. */
export default function DirectionsLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`${hanken.variable} ${albert.variable} flex flex-1 flex-col`}>{children}</div>
  );
}
