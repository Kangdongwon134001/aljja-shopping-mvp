export type GeocodingConfig = { schemaVersion: 1; endpoint: string; provider: string; privacyUrl: string; policyUrl: string };
export type AddressResult = { lat: string; lon: string; display_name: string };

const CACHE_MS = 10 * 60 * 1000;
const INTERVAL_MS = 1100;
const cache = new Map<string, { at: number; results: AddressResult[] }>();
let lastRequest = -Infinity;
let pending = false;

function httpsUrl(value: unknown): value is string {
  if (typeof value !== "string") return false;
  try { return new URL(value).protocol === "https:"; } catch { return false; }
}
export function parseGeocodingConfig(value: unknown): GeocodingConfig | null {
  if (!value || typeof value !== "object") throw new Error("invalid config");
  const c = value as { schemaVersion?: unknown; endpoint?: unknown; provider?: unknown; privacyUrl?: unknown; policyUrl?: unknown };
  if (c.schemaVersion === 1 && c.endpoint === null) return null;
  if (c.schemaVersion !== 1 || !httpsUrl(c.endpoint) || typeof c.provider !== "string" ||
      !c.provider.trim() || c.provider.length > 80 || !httpsUrl(c.privacyUrl) || !httpsUrl(c.policyUrl))
    throw new Error("invalid config");
  // The public OSM server requires app-wide limits and an informed operator decision.
  // Use an independently operated, approved gateway instead.
  if (new URL(c.endpoint!).hostname.toLowerCase() === "nominatim.openstreetmap.org") throw new Error("public endpoint unavailable");
  return c as GeocodingConfig;
}

// Cache only in memory. Cross-device rate limits require a shared gateway.
export async function searchAddress(config: GeocodingConfig, query: string): Promise<AddressResult[]> {
  const q = query.trim().replace(/\s+/g, " ");
  if (q.length < 3 || q.length > 150) throw new Error("query");
  const key = config.endpoint + "\0" + q.toLocaleLowerCase("ko-KR");
  const now = Date.now(), hit = cache.get(key);
  if (hit && now - hit.at < CACHE_MS && now >= hit.at) return hit.results;
  if (pending || now - lastRequest < INTERVAL_MS) throw new Error("rate");
  pending = true; lastRequest = now;
  try {
    const url = new URL(config.endpoint);
    url.search = new URLSearchParams({ q, format: "jsonv2", countrycodes: "kr", limit: "5", "accept-language": "ko" }).toString();
    const response = await fetch(url, { signal: AbortSignal.timeout(15000), credentials: "omit" });
    if (!response.ok) throw new Error("unavailable");
    const data: unknown = await response.json();
    if (!Array.isArray(data)) throw new Error("unavailable");
    const results = data.slice(0, 5).filter((r): r is AddressResult => !!r &&
      typeof r.lat === "string" && typeof r.lon === "string" && typeof r.display_name === "string" &&
      r.display_name.length > 0 && r.display_name.length <= 500 && r.lat.trim() !== "" && r.lon.trim() !== "" &&
      Number.isFinite(Number(r.lat)) && Math.abs(Number(r.lat)) <= 90 &&
      Number.isFinite(Number(r.lon)) && Math.abs(Number(r.lon)) <= 180);
    if (cache.size >= 50) cache.delete(cache.keys().next().value!);
    cache.set(key, { at: now, results });
    return results;
  } finally { pending = false; }
}
