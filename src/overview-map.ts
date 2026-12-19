import type { Point, Store } from "./types";

export type OverviewTile = { x: number; y: number; path: string };
export type OverviewIndex = { version: 2; bounds: [number, number, number, number]; xScale: number;
  shardSize: number; shards: { x: number; y: number }[] };
export type OverviewFrame = { left: number; top: number; width: number; height: number };

export function parseOverviewIndex(value: unknown): OverviewIndex {
  if (!value || typeof value !== "object") throw new Error("invalid overview");
  const d = value as Record<string, unknown>;
  if (d.version !== 2 || !Array.isArray(d.bounds) || d.bounds.length !== 4 || !d.bounds.every(Number.isFinite) ||
      d.bounds[0] >= d.bounds[2] || d.bounds[1] >= d.bounds[3] ||
      typeof d.xScale !== "number" || !Number.isFinite(d.xScale) || d.xScale <= 0 ||
      !Number.isInteger(d.shardSize) || (d.shardSize as number) < 1 || (d.shardSize as number) > 20 ||
      !Array.isArray(d.shards) || d.shards.length > 1024 || !d.shards.every(s => s &&
        Number.isInteger(s.x) && s.x >= 0 && s.x < 1000 && Number.isInteger(s.y) && s.y >= 0 && s.y < 1000))
    throw new Error("invalid overview");
  return d as OverviewIndex;
}

export function overviewFrame(index: OverviewIndex, origin: Point, stores: Store[], size: { width: number; height: number }): OverviewFrame | null {
  const [south, west, north, east] = index.bounds;
  if (origin.lat < south || origin.lat > north || origin.lng < west || origin.lng > east) return null;
  const project = (p: Point) => ({ x: (p.lng - west) * 10000 * index.xScale, y: (north - p.lat) * 10000 });
  const center = project(origin), nearest = stores.slice(0, 3).map(project);
  const width = Math.min(1400, Math.max(420, ...nearest.flatMap(p => [
    Math.abs(p.x - center.x) * 2.5, Math.abs(p.y - center.y) * 2.5 * size.width / size.height,
  ])));
  const height = width * size.height / size.width;
  return { left: center.x - width / 2, top: center.y - height / 2, width, height };
}

export function visibleOverviewShards(index: OverviewIndex, frame: OverviewFrame) {
  const span = index.shardSize * 200;
  return index.shards.filter(({ x, y }) => x * span * index.xScale < frame.left + frame.width + 30 &&
    (x + 1) * span * index.xScale > frame.left - 30 && y * span < frame.top + frame.height + 30 &&
    (y + 1) * span > frame.top - 30).map(({ x, y }) => `${x}-${y}`);
}
