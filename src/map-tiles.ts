export type MapTiles = { schemaVersion: 1; enabled: true; urlTemplate: string; attributionName: string; attributionUrl: string; maxZoom: number };

export function parseMapTiles(value: unknown): MapTiles | null {
  if (!value || typeof value !== "object") throw new Error("invalid map configuration");
  const c = value as Record<string, unknown>;
  if (c.schemaVersion === 1 && c.enabled === false) return null;
  if (c.schemaVersion !== 1 || c.enabled !== true || typeof c.urlTemplate !== "string" ||
      !["{z}", "{x}", "{y}"].every(part => (c.urlTemplate as string).includes(part)) ||
      typeof c.attributionName !== "string" || !c.attributionName.trim() || c.attributionName.length > 100 ||
      typeof c.attributionUrl !== "string" || !Number.isInteger(c.maxZoom) || (c.maxZoom as number) < 1 || (c.maxZoom as number) > 22)
    throw new Error("invalid map configuration");
  try {
    if (new URL(c.urlTemplate).protocol !== "https:" || new URL(c.attributionUrl).protocol !== "https:") throw new Error();
  } catch { throw new Error("invalid map configuration"); }
  return c as MapTiles;
}
