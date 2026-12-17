// Turns a shop's street address into map coordinates for the Apple card's
// lock screen location. Uses OpenStreetMap's Nominatim search, which asks for
// an identifying User-Agent and light use; Repass calls it only when an owner
// saves a changed address. Returns null if the address can't be found.

export async function geocodeAddress(address: string): Promise<{ latitude: number; longitude: number } | null> {
  const query = address.trim();
  if (!query) return null;
  try {
    const url = `https://nominatim.openstreetmap.org/search?format=json&limit=1&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, {
      headers: { "User-Agent": "Repass loyalty cards (https://repassconnect.com)", Accept: "application/json" },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (!res.ok) return null;
    const results = (await res.json()) as { lat?: string; lon?: string }[];
    const first = results[0];
    const latitude = Number(first?.lat);
    const longitude = Number(first?.lon);
    if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) return null;
    return { latitude, longitude };
  } catch {
    return null;
  }
}
