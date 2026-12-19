import contextlib
import io
import json
import os
import tempfile
import unittest
import urllib.error
from datetime import date
from pathlib import Path
from unittest.mock import patch

import probe_kca_api as probe


class ProbeTests(unittest.TestCase):
    def test_xml_success_and_error(self):
        raw = b"<response><resultCode>00</resultCode><result><row><entpId>1</entpId><entpName>A</entpName></row></result></response>"
        self.assertEqual(probe.parse_response(raw, {"entpId", "entpName"}), [{"entpId": "1", "entpName": "A"}])
        for bad in (b"<response><resultCode>20</resultCode></response>", b"not xml",
                    b"<OpenAPI_ServiceResponse><returnReasonCode>30</returnReasonCode></OpenAPI_ServiceResponse>"):
            with self.assertRaises(probe.ProbeError):
                probe.parse_response(bad, {"entpId"})

    def test_normalization_rejects_wrong_date_and_conflicts(self):
        row = {"entpId": "1", "goodId": "2", "goodInspectDay": "20261120",
               "goodPrice": "1,000", "goodDcYn": "N"}
        stores, products = {"1": {"entpName": "Store"}}, {"2": {"goodName": "Product"}}
        result, rejected = probe.normalize_prices([row, row, {**row, "goodPrice": "1200"},
            {**row, "goodInspectDay": "20261113"}], stores, products, date(2026, 11, 20))
        self.assertEqual(result, [])
        self.assertEqual(rejected, 4)
        result, rejected = probe.normalize_prices([row], stores, products, date(2026, 11, 20))
        self.assertEqual((result[0]["priceKRW"], rejected), (1000, 0))

    def test_network_error_hides_key(self):
        with patch.object(probe.urllib.request, "urlopen",
                          side_effect=urllib.error.URLError("secret-key")):
            with self.assertRaises(probe.ProbeError) as caught:
                probe.fetch("getStoreInfoSvc.do", {}, "secret-key", {"entpId"})
        self.assertNotIn("secret-key", str(caught.exception))

    def test_cli_with_mocked_provider(self):
        def fake_fetch(endpoint, params, key, required):
            if endpoint == "getStoreInfoSvc.do":
                return [{"entpId": "1", "entpName": "Store", "roadAddrBasic": "Road"}]
            if endpoint == "getProductInfoSvc.do":
                return [{"goodId": "2", "goodName": "Product"}]
            self.assertEqual(params, {"goodInspectDay": "20261120", "entpId": "1"})
            return [{"entpId": "1", "goodId": "2", "goodInspectDay": "20261120", "goodPrice": "1000"}]
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / "review.json"
            args = ["probe", "--store-id", "1", "--date", "2026-11-20", "--output", str(output)]
            with patch.dict(os.environ, {"KCA_PRICE_API_KEY": "secret-key"}), \
                 patch("sys.argv", args), patch.object(probe, "fetch", side_effect=fake_fetch), \
                 contextlib.redirect_stdout(io.StringIO()):
                self.assertEqual(probe.main(), 0)
            result = json.loads(output.read_text(encoding="utf8"))
            self.assertEqual(result["acceptedRows"], 1)
            self.assertNotIn("secret-key", output.read_text(encoding="utf8"))

    def test_duplicate_identifiers_and_invalid_day(self):
        with self.assertRaises(probe.ProbeError):
            probe.index_rows([{"entpId": "1", "entpName": "A"}, {"entpId": "1", "entpName": "B"}], "entpId")
        with self.assertRaises(Exception):
            probe.survey_day("2026-11-19")


if __name__ == "__main__":
    unittest.main()
