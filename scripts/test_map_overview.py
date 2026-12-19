import unittest

from build_map_overview import build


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


if __name__ == "__main__":
    unittest.main()
