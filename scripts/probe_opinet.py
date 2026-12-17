"""Check one official Opinet price endpoint without saving the API key."""

import getpass
import json
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, build_opener
from xml.etree import ElementTree

ENDPOINT = "https://www.opinet.co.kr/api/avgSidoPrice.do"
ROOT = Path(__file__).resolve().parents[1]


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def main():
    key = getpass.getpass("Opinet API key (hidden): ").strip()
    if not key:
        raise SystemExit("No key supplied")
    params = {"out": "xml", "sido": "02", "prodcd": "B027"}
    query = urlencode({**params, "certkey": key})
    status, record, error_type = None, None, None
    try:
        with build_opener(NoRedirect()).open(ENDPOINT + "?" + query, timeout=20) as response:
            status = response.status
            body = response.read(100000)
        root = ElementTree.fromstring(body)
        oil = root.find(".//OIL")
        if oil is not None:
            record = {name: oil.findtext(name) for name in ("SIDOCD", "SIDONM", "PRODCD", "PRICE", "DIFF")}
    except HTTPError as error:
        status, error_type = error.code, "HTTPError"
    except (URLError, TimeoutError, ElementTree.ParseError) as error:
        error_type = type(error).__name__
    evidence = {
        "checkedAt": datetime.now(timezone(timedelta(hours=9))).isoformat(timespec="seconds"),
        "endpoint": ENDPOINT, "parametersWithoutKey": params, "httpStatus": status,
        "record": record, "errorType": error_type,
        "note": "인증키는 기록하지 않는다. 지역 평균가는 매장별 가격이 아니다.",
    }
    (ROOT / "evidence" / "opinet-probe.json").write_text(
        json.dumps(evidence, ensure_ascii=False, indent=2) + "\n", encoding="utf-8"
    )
    print(f"HTTP {status}; valid record: {record is not None}; evidence saved without key")


if __name__ == "__main__":
    main()
