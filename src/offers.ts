import leaflet from "./data/offers.json";

export type Offer = {
  id: string;
  name: string;
  price: number;
  condition: string;
  from: string;
  through: string;
};

// Advertised leaflet prices are never used as store-level comparison prices.
export const offerSource = leaflet.source;
export const offers: Offer[] = leaflet.offers;

export function koreanDate(now: number): string {
  return new Date(now + 9 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

export function activeOffers(now: number, list: Offer[] = offers): Offer[] {
  const date = koreanDate(now);
  return list.filter(offer => offer.from <= date && date <= offer.through);
}
