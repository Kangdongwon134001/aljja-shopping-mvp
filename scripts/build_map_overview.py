"""Build a lightweight, generalized visual overview from the bundled OSM road graph."""
import json
from collections import defaultdict
from math import cos, radians
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]


def build(graph):
    south, west, north, east = graph["bounds"]
    scale = graph["coordinateScale"]
    x_scale = round(cos(radians((north + south) / 2)), 6)
    # Quantize to roughly 20 m for the preview only. Routing keeps the original graph.
    points = [(round((lon / scale - west) * 10000 / 2) * 2,
               round((north - lat / scale) * 10000 / 2) * 2) for lat, lon in graph["nodes"]]
    tiles = defaultdict(set)
    for a, b, flags in graph["edges"]:
        if not flags:
            continue
        p, q = points[a], points[b]
        if p == q or not all(0 <= x <= (east - west) * 10000 and 0 <= y <= (north - south) * 10000 for x, y in (p, q)):
            continue
        tile = (int((p[0] + q[0]) // 400), int((p[1] + q[1]) // 400))
        tiles[tile].add(tuple(sorted((p, q))))

    def path_for(edges):
        adjacent = defaultdict(set)
        for p, q in edges:
            adjacent[p].add(q)
            adjacent[q].add(p)
        unused = set(edges)

        def take(start, nxt):
            chain = [start, nxt]
            unused.remove(tuple(sorted((start, nxt))))
            while len(adjacent[nxt]) == 2:
                following = next(p for p in adjacent[nxt] if p != chain[-2])
                edge = tuple(sorted((nxt, following)))
                if edge not in unused:
                    break
                unused.remove(edge)
                chain.append(following)
                nxt = following
            return "M" + " ".join(f"{round(x * x_scale)},{y}" for x, y in chain)

        paths = []
        for p in sorted(adjacent):
            if len(adjacent[p]) != 2:
                for q in sorted(adjacent[p]):
                    if tuple(sorted((p, q))) in unused:
                        paths.append(take(p, q))
        while unused:
            p, q = min(unused)
            paths.append(take(p, q))
        return "".join(paths)

    return {"version": 1, "bounds": [south, west, north, east], "xScale": x_scale,
            "sourceDate": graph["sourceDate"], "source": graph["source"], "license": graph["license"],
            "tiles": [{"x": x, "y": y, "path": path_for(edges)} for (x, y), edges in sorted(tiles.items())]}


def write_shards(overview, directory, shard_size=3):
    """Write a small index and independently loadable groups of preview tiles."""
    groups = defaultdict(list)
    for tile in overview["tiles"]:
        groups[(tile["x"] // shard_size, tile["y"] // shard_size)].append(tile)
    directory.mkdir(parents=True, exist_ok=True)
    for (x, y), tiles in sorted(groups.items()):
        (directory / f"{x}-{y}.json").write_text(json.dumps(tiles, separators=(",", ":")), encoding="utf8")
    index = {key: value for key, value in overview.items() if key not in ("version", "tiles")}
    index.update({"version": 2, "shardSize": shard_size, "shards": [{"x": x, "y": y} for x, y in sorted(groups)]})
    return index


if __name__ == "__main__":
    graph = json.loads((ROOT / "public/data/roads.json").read_text(encoding="utf8"))
    target = ROOT / "public/data/map-overview.json"
    overview = build(graph)
    target.write_text(json.dumps(overview, separators=(",", ":")), encoding="utf8")
    index = write_shards(overview, ROOT / "public/data/map-overview")
    (ROOT / "public/data/map-overview-index.json").write_text(json.dumps(index, separators=(",", ":")), encoding="utf8")
    print(f"{target.name} · {target.stat().st_size:,} bytes")
