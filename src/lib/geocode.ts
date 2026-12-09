import type { Place } from "./types";

// Address / store search with Photon (OpenStreetMap data, free, no key).
// shortcut: Photon's public server is fair-use only; fine for a couple, switch geocoder if the app grows.
export async function geocode(q: string, near?: { lat: number; lng: number } | null): Promise<Place[]> {
  const params = new URLSearchParams({ q, limit: "6" });
  if (near) {
    params.set("lat", String(near.lat));
    params.set("lon", String(near.lng));
  }
  const res = await fetch(`https://photon.komoot.io/api/?${params}`);
  if (!res.ok) throw new Error(`Address search failed (${res.status})`);
  const data = (await res.json()) as {
    features: { geometry: { coordinates: [number, number] }; properties: Record<string, string | undefined> }[];
  };
  return data.features.map(({ geometry, properties: p }) => {
    const street = [p.housenumber, p.street].filter(Boolean).join(" ");
    const label = [p.name, street, p.city ?? p.town ?? p.village, p.state]
      .filter((part, i, all) => part && all.indexOf(part) === i)
      .join(", ");
    return { label, lat: geometry.coordinates[1], lng: geometry.coordinates[0] };
  });
}
