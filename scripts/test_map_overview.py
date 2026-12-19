import unittest
import json
import tempfile
from pathlib import Path

from build_map_overview import build, write_shards


class MapOverviewTests(unittest.TestCase):
    def test_generalizes_edges_and_retains_source(self):
        graph = {"bounds": [37.0, 126.0, 37.1, 126.1], "coordinateScale": 1000000,
                 "sourceDate": "2026-12-16", "source": "https://example.com", "license": "ODbL",
                 "nodes": [[37090000, 126010000], [37088000, 126012000], [37086000, 126014000],
                           [37085000, 126015000]], "edges": [[0, 1, 1], [1, 2, 3], [2, 3, 0]]}
        result = build(graph)
        self.assertEqual(result["source"], graph["source"])
        self.assertEqual(result["license"], "ODbL")
        self.assertTrue(result["tiles"])
        self.assertTrue(all(t["path"].startswith("M") for t in result["tiles"]))
        self.assertEqual(result, build(graph))

    def test_discards_collapsed_and_non_road_edges(self):
        graph = {"bounds": [37, 126, 37.1, 126.1], "coordinateScale": 1000000,
                 "sourceDate": "2026-12-16", "source": "test", "license": "test",
                 "nodes": [[37090000, 126010000], [37090001, 126010001]], "edges": [[0, 1, 1], [0, 1, 0]]}
        self.assertEqual(build(graph)["tiles"], [])

    def test_shards_preserve_all_tiles(self):
        overview = {"version": 1, "bounds": [37, 126, 38, 127], "xScale": .8,
                    "tiles": [{"x": 0, "y": 0, "path": "M1,1"}, {"x": 3, "y": 2, "path": "M2,2"}]}
        with tempfile.TemporaryDirectory() as folder:
            index = write_shards(overview, Path(folder))
            self.assertEqual(index["version"], 2)
            self.assertEqual(index["shards"], [{"x": 0, "y": 0}, {"x": 1, "y": 0}])
            tiles = [tile for shard in index["shards"] for tile in json.loads(
                (Path(folder) / f"{shard['x']}-{shard['y']}.json").read_text(encoding="utf8"))]
            self.assertCountEqual(tiles, overview["tiles"])


if __name__ == "__main__":
    unittest.main()
