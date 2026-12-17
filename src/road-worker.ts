import type { Point, RouteMatrix, Segment, TravelMode } from "./types";

type Graph = { coordinateScale: number; nodes: [number, number][]; edges: [number, number, number][] };
type Link = { to: number; distance: number };
type Request = { url: string; points: (Point & { id: string })[]; mode: TravelMode };
let cached: { url: string; graph: Graph } | null = null;

function meters(a: [number, number], b: [number, number]) {
  const rad = Math.PI / 180;
  const dlat = (b[0] - a[0]) * rad, dlng = (b[1] - a[1]) * rad;
  const h = Math.sin(dlat / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(dlng / 2) ** 2;
  return 6371000 * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(Math.max(0, 1 - h)));
}
class Heap {
  private data: [number, number][] = [];
  push(value: [number, number]) {
    const a = this.data; let i = a.length; a.push(value);
    while (i > 0) { const p = (i - 1) >> 1; if (a[p][0] <= value[0]) break; a[i] = a[p]; i = p; }
    a[i] = value;
  }
  pop(): [number, number] | undefined {
    const a = this.data; if (!a.length) return undefined;
    const first = a[0], last = a.pop()!;
    if (a.length) {
      let i = 0;
      while (true) {
        let child = i * 2 + 1;
        if (child >= a.length) break;
        if (child + 1 < a.length && a[child + 1][0] < a[child][0]) child++;
        if (a[child][0] >= last[0]) break;
        a[i] = a[child]; i = child;
      }
      a[i] = last;
    }
    return first;
  }
}
function calculate(graph: Graph, request: Request): RouteMatrix {
  const nodes: [number, number][] = graph.nodes.map(n => [n[0] / graph.coordinateScale, n[1] / graph.coordinateScale]);
  const links: Link[][] = Array.from({ length: nodes.length }, () => []);
  const active = new Uint8Array(nodes.length);
  for (const [a, b, flags] of graph.edges) {
    const forward = request.mode === "car" ? 1 : 4, reverse = request.mode === "car" ? 2 : 8;
    if (!(flags & (forward | reverse))) continue;
    const length = meters(nodes[a], nodes[b]);
    if (flags & forward) { links[a].push({ to: b, distance: length }); active[a] |= 2; active[b] |= 1; }
    if (flags & reverse) { links[b].push({ to: a, distance: length }); active[b] |= 2; active[a] |= 1; }
  }
  const snapped = request.points.map(point => {
    const coord: [number, number] = [point.lat, point.lng];
    let index = -1, offset = Infinity;
    // A snapped stop needs both an incoming and outgoing edge for a round trip.
    for (let i = 0; i < nodes.length; i++) if (active[i] === 3) {
      const d = meters(coord, nodes[i]); if (d < offset) { index = i; offset = d; }
    }
    return { ...point, coord, index, offset };
  });
  const matrix: RouteMatrix = {};
  const targets = new Set(snapped.filter(p => p.index >= 0 && p.offset <= 300).map(p => p.index));
  for (const start of snapped) {
    if (start.index < 0 || start.offset > 300) continue;
    const dist = new Float64Array(nodes.length); dist.fill(Infinity); dist[start.index] = 0;
    const previous = new Int32Array(nodes.length); previous.fill(-1);
    const heap = new Heap(); heap.push([0, start.index]);
    const remaining = new Set(targets);
    let item: [number, number] | undefined;
    while ((item = heap.pop())) {
      const [cost, at] = item; if (cost !== dist[at]) continue;
      remaining.delete(at);
      if (!remaining.size) break;
      for (const edge of links[at]) {
        const next = cost + edge.distance;
        if (next < dist[edge.to]) { dist[edge.to] = next; previous[edge.to] = at; heap.push([next, edge.to]); }
      }
    }
    for (const end of snapped) {
      if (start.id === end.id || end.index < 0 || end.offset > 300 || !Number.isFinite(dist[end.index])) continue;
      if (meters(start.coord, end.coord) < 1) {
        matrix[start.id + "|" + end.id] = { meters: 0, snapMeters: 0, path: [start.coord, end.coord] };
        continue;
      }
      const indices: number[] = []; let at = end.index;
      while (at !== -1) { indices.push(at); if (at === start.index) break; at = previous[at]; }
      if (indices[indices.length - 1] !== start.index) continue;
      indices.reverse();
      const segment: Segment = {
        meters: dist[end.index] + start.offset + end.offset,
        snapMeters: Math.max(start.offset, end.offset),
        path: [start.coord, ...indices.map(i => nodes[i]), end.coord],
      };
      matrix[start.id + "|" + end.id] = segment;
    }
  }
  return matrix;
}
self.onmessage = async (event: MessageEvent<Request>) => {
  try {
    const request = event.data;
    if (!cached || cached.url !== request.url) {
      const response = await fetch(request.url);
      if (!response.ok) throw new Error("도로망을 불러오지 못했습니다.");
      cached = { url: request.url, graph: await response.json() as Graph };
    }
    self.postMessage({ ok: true, matrix: calculate(cached.graph, request) });
  } catch {
    self.postMessage({ ok: false });
  }
};
