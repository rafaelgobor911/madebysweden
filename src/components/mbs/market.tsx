import { MapPin } from "lucide-react";
import Link from "next/link";

import { bmvLinks } from "@/lib/site";

import { Label, Photo } from "./bits";

/** Car from Buy My Volvo (cars are only sold there, plan 4.7). */
export function CarCard({
  car,
}: {
  car: { title: string; year: string; km: string; price: string; place: string; plate: string };
}) {
  return (
    <li className="grid snap-start content-start gap-1.5">
      <a
        href={bmvLinks.model(car.plate.toLowerCase())}
        tabIndex={-1}
        aria-hidden="true"
        className="mb-2"
      >
        <Photo name={car.plate} ratio="4/3" size="md" />
      </a>
      <h3 className="text-heading">
        <a href={bmvLinks.model(car.plate.toLowerCase())} className="hover:text-primary">
          {car.title}
        </a>
      </h3>
      <p className="text-meta text-muted-foreground">
        {car.year} · {car.km} · {car.place}
      </p>
      <p className="text-[1.375rem] font-extrabold tracking-[-0.03em]">{car.price}</p>
    </li>
  );
}

/** Horizontal row on phones, three columns from 1024px. */
export function CarRow({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="-mx-4 overflow-x-auto px-4 lg:mx-0 lg:overflow-visible lg:px-0"
      role="region"
      aria-label="Carros à venda"
      tabIndex={0}
    >
      <ul className="grid snap-x snap-mandatory auto-cols-[minmax(15rem,80%)] grid-flow-col gap-4 pb-1 lg:grid-flow-row lg:grid-cols-3 lg:gap-8">
        {children}
      </ul>
    </div>
  );
}

export interface PartSummary {
  slug: string;
  title: string;
  category: string;
  condition: string;
  price: string;
  place: string;
  compatible: { model: string; years: string }[];
}

export const partHref = (p: { slug: string }) => `/pecas/${p.slug}`;

/** Part or accessory listing in a list. */
export function PartCard({ part }: { part: PartSummary }) {
  return (
    <li className="grid grid-cols-[6.5rem_1fr] gap-4 border-t border-border py-5 sm:grid-cols-[10rem_1fr]">
      <Link href={partHref(part)} tabIndex={-1} aria-hidden="true">
        <Photo name={part.compatible[0]?.model ?? "Peça"} ratio="1/1" size="sm" />
      </Link>
      <div className="grid content-start gap-1">
        <Label>
          {part.category} · {part.condition}
        </Label>
        <h3 className="text-heading">
          <Link href={partHref(part)} className="hover:text-primary">
            {part.title}
          </Link>
        </h3>
        <p className="text-meta text-muted-foreground">
          Serve em {part.compatible.map((c) => `${c.model} (${c.years})`).join(", ")}
        </p>
        <p className="flex flex-wrap items-center gap-x-3 text-meta">
          <strong className="text-[1.125rem] font-extrabold">{part.price}</strong>
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <MapPin className="size-3.5" aria-hidden />
            {part.place}
          </span>
        </p>
      </div>
    </li>
  );
}
