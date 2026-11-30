import { MapPin } from "lucide-react";
import Link from "next/link";

import type { BmvCar } from "@/lib/bmv/cars";
import type { PartPhoto, PartSummary } from "@/lib/parts/queries";
import { CONDITIONS, fitLabel, formatPrice } from "@/lib/parts/rules";

import { Label, Photo } from "./bits";

/** Car from Buy My Volvo (cars are only sold there, plan 4.7): links to the listing on the BMV. */
export function CarCard({ car }: { car: BmvCar }) {
  return (
    <li className="grid snap-start content-start gap-1.5">
      <a href={car.url} tabIndex={-1} aria-hidden="true" className="mb-2">
        {car.photo ? (
          // BMV's own photos (its Supabase Storage), already in two sizes
          <img
            src={car.photo.src}
            srcSet={car.photo.srcSet}
            sizes="(min-width: 1024px) 33vw, 80vw"
            width={car.photo.width}
            height={car.photo.height}
            alt=""
            loading="lazy"
            decoding="async"
            className="aspect-[4/3] w-full bg-granite object-cover"
          />
        ) : (
          <Photo name={car.modelName} ratio="4/3" size="md" />
        )}
      </a>
      <h3 className="text-heading">
        <a href={car.url} className="hover:text-primary">
          {car.title}
        </a>
      </h3>
      <p className="text-meta text-muted-foreground">
        {car.years} · {car.km} · {car.place}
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

export const partHref = (p: { path: string }) => p.path;

/** A member photo as the Photo component expects it (no caption or credit). */
export const asMedia = (ph: PartPhoto) => ({
  ...ph,
  caption: null,
  credit: null,
  sourceUrl: null,
});

/** Part or accessory ad in a list. */
export function PartCard({ part }: { part: PartSummary }) {
  const plate = part.fits[0]?.name ?? "Peça";
  return (
    <li className="grid grid-cols-[6.5rem_1fr] gap-4 border-t border-border py-5 sm:grid-cols-[10rem_1fr]">
      <Link href={part.path} tabIndex={-1} aria-hidden="true">
        <Photo
          name={plate}
          media={part.cover ? asMedia(part.cover) : null}
          ratio="1/1"
          size="sm"
          sizes="(min-width: 640px) 10rem, 6.5rem"
        />
      </Link>
      <div className="grid content-start gap-1">
        <Label>
          {part.category.name} · {CONDITIONS[part.condition]}
        </Label>
        <h3 className="text-heading">
          <Link href={part.path} className="hover:text-primary">
            {part.title}
          </Link>
        </h3>
        <p className="text-meta text-muted-foreground">
          Serve em {part.fits.map(fitLabel).join(", ")}
        </p>
        <p className="flex flex-wrap items-center gap-x-3 text-meta">
          <strong className="text-[1.125rem] font-extrabold">{formatPrice(part.priceCents)}</strong>
          <span className="inline-flex items-center gap-1 text-muted-foreground">
            <MapPin className="size-3.5" aria-hidden />
            {part.city}/{part.uf}
          </span>
        </p>
      </div>
    </li>
  );
}
