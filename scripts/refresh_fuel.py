"""Refresh the regional average when OPINET_API_KEY is configured.

The key never enters the generated file or logs.
"""
import json
import os
from datetime import datetime, timedelta, timezone
from pathlib import Path
from urllib.parse import urlencode
from urllib.request import HTTPRedirectHandler, build_opener
from xml.etree import ElementTree

ROOT = Path(__file__).resolve().parents[1]
KEY = os.environ.get("OPINET_API_KEY", "").strip()


class NoRedirect(HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        return None


def main():
    if not KEY:
        print("OPINET_API_KEY 미설정. 기존 유가 자료를 유지합니다.")
        return
    query = urlencode({"certkey": KEY, "out": "xml", "sido": "02", "prodcd": "B027"})
    try:
        with build_opener(NoRedirect()).open(
            "https://www.opinet.co.kr/api/avgSidoPrice.do?" + query, timeout=30
        ) as response:
            root = ElementTree.fromstring(response.read(100000))
        record = root.find(".//OIL")
        if record is None or record.findtext("SIDONM") != "경기" or record.findtext("PRODCD") != "B027":
            raise ValueError("Unexpected response")
        price = float(record.findtext("PRICE", "0"))
        if not 100 < price < 10000:
            raise ValueError("Invalid price")
    except Exception:
        raise SystemExit("오피넷 갱신 실패. 기존 자료를 유지합니다.") from None
    data = {"priceKRWPerLiter": price, "region": "경기", "fuel": "보통휘발유",
            "checkedAt": datetime.now(timezone(timedelta(hours=9))).isoformat(timespec="seconds"),
            "source": "https://www.opinet.co.kr/user/custapi/openApiInfoDtl.do?apiId=6"}
    target = ROOT / "public/data/fuel.json"
    temporary = target.with_suffix(".tmp")
    temporary.write_text(json.dumps(data, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    temporary.replace(target)
    print("경기 평균 유가 갱신 완료")


if __name__ == "__main__":
    main()
