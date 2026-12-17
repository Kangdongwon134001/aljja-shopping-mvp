"""Extract a small, attributed road graph from a South Korea OSM PBF.

Requires osmium==4.4.0. The graph is for approximate comparison, not navigation.
Usage: python scripts/build_road_graph.py path/to/south-korea-261216.osm.pbf
"""
import argparse
import json
from pathlib import Path

import osmium

ROOT = Path(__file__).resolve().parents[1]
BOUNDS = (37.34, 126.68, 37.54, 126.94)  # south, west, north, east
CAR = {"motorway", "motorway_link", "trunk", "trunk_link", "primary", "primary_link",
       "secondary", "secondary_link", "tertiary", "tertiary_link", "unclassified",
       "residential", "living_street", "service", "road"}
FOOT = (CAR - {"motorway", "motorway_link", "trunk", "trunk_link"}) | {
    "footway", "pedestrian", "path", "steps", "track", "cycleway"
}
DENIED = {"no", "private", "agricultural", "forestry", "delivery", "destination"}


def allowed(tags, keys):
    for key in keys:
        if key in tags:
            return tags[key] not in DENIED
    return True


def directions(oneway):
    if oneway in {"yes", "1", "true"}:
        return True, False
    if oneway == "-1":
        return False, True
    return True, True


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("pbf", type=Path)
    parser.add_argument("--source-date", default="2026-12-16")
    args = parser.parse_args()
    south, west, north, east = BOUNDS
    coordinates = {}
    for node in osmium.FileProcessor(args.pbf, osmium.osm.NODE):
        if node.location.valid():
            lat, lng = node.location.lat, node.location.lon
            if south <= lat <= north and west <= lng <= east:
                coordinates[node.id] = (round(lat * 1_000_000), round(lng * 1_000_000))
    indices, nodes, edges = {}, [], []

    def index(identifier):
        if identifier not in indices:
            indices[identifier] = len(nodes)
            nodes.append(coordinates[identifier])
        return indices[identifier]

    for way in osmium.FileProcessor(args.pbf, osmium.osm.WAY):
        tags = dict(way.tags)
        highway = tags.get("highway")
        if highway not in CAR | FOOT:
            continue
        car = highway in CAR and allowed(tags, ("motorcar", "motor_vehicle", "vehicle", "access"))
        foot = highway in FOOT and allowed(tags, ("foot", "access"))
        if not car and not foot:
            continue
        car_forward, car_reverse = directions(tags.get("oneway", "yes" if tags.get("junction") == "roundabout" else "no"))
        foot_forward, foot_reverse = directions(tags.get("oneway:foot", "no"))
        flags = (int(car and car_forward) | int(car and car_reverse) << 1 |
                 int(foot and foot_forward) << 2 | int(foot and foot_reverse) << 3)
        refs = [node.ref for node in way.nodes]
        for first, second in zip(refs, refs[1:]):
            if first != second and first in coordinates and second in coordinates:
                edges.append((index(first), index(second), flags))
    if len(nodes) < 1000 or len(edges) < 1000:
        raise RuntimeError("도로망 추출 결과가 비정상적입니다.")
    graph = {
        "version": 1, "bounds": BOUNDS, "sourceDate": args.source_date,
        "source": "https://download.geofabrik.de/asia/south-korea.html",
        "license": "https://opendatacommons.org/licenses/odbl/1-0/",
        "coordinateScale": 1_000_000, "nodes": nodes, "edges": edges,
    }
    target = ROOT / "public/data/roads.json"
    target.parent.mkdir(parents=True, exist_ok=True)
    target.write_text(json.dumps(graph, separators=(",", ":")) + "\n", encoding="utf-8")
    print(f"{len(nodes)} nodes, {len(edges)} edges, {target.stat().st_size} bytes")


if __name__ == "__main__":
    main()
