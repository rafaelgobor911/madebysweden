import { bmvCars } from "@/lib/bmv/client";
import { bmvLinks } from "@/lib/site";

import { MoreLink } from "./bits";
import { CarCard, CarRow } from "./market";

/**
 * Cars for sale on Buy My Volvo (plan 4.8): the newest, or those of a model hub.
 * When the BMV is not configured or does not answer, only the links (D-102).
 * Render inside <Suspense>: the list comes from the BMV (cached for 15 minutes).
 */
export async function BmvCars({ model }: { model?: { id: string; name: string } }) {
  const result = await bmvCars({ modelId: model?.id, limit: 3 });
  const all = model ? bmvLinks.model(model.id) : bmvLinks.home;
  const sell = <MoreLink href={bmvLinks.sell}>Anunciar meu Volvo</MoreLink>;

  // no answer, or cars the BMV counts but none that fit the contract: only the links
  if (!result || (result.cars.length === 0 && result.total > 0)) {
    return (
      <div className="grid gap-2">
        <p className="max-w-[40rem] text-muted-foreground">
          {model
            ? `Os ${model.name} à venda estão no Buy My Volvo, o site de compra e venda do ecossistema.`
            : "Os carros à venda estão no Buy My Volvo, o site de compra e venda do ecossistema."}
        </p>
        <div className="flex flex-wrap gap-x-8">
          <MoreLink href={all}>
            {model ? `Ver ${model.name} à venda no Buy My Volvo` : "Ver carros no Buy My Volvo"}
          </MoreLink>
          {sell}
        </div>
      </div>
    );
  }

  if (result.cars.length === 0) {
    return (
      <div className="grid gap-2">
        <p className="text-muted-foreground">
          {model
            ? `Nenhum ${model.name} à venda no Buy My Volvo agora.`
            : "Nenhum carro à venda no Buy My Volvo agora."}
        </p>
        <div className="flex flex-wrap gap-x-8">
          <MoreLink href={bmvLinks.home}>Ver todos os Volvo à venda</MoreLink>
          {sell}
        </div>
      </div>
    );
  }

  return (
    <>
      <CarRow>
        {result.cars.map((car) => (
          <CarCard key={car.id} car={car} />
        ))}
      </CarRow>
      <div className="flex flex-wrap gap-x-8">
        <MoreLink href={all}>
          {model
            ? result.total > 1
              ? `Ver os ${result.total.toLocaleString("pt-BR")} ${model.name} à venda`
              : `Ver no Buy My Volvo`
            : `Ver todos os ${result.total.toLocaleString("pt-BR")} carros à venda`}
        </MoreLink>
        {sell}
      </div>
    </>
  );
}
