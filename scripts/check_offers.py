"""Check manually curated leaflet facts against the public source without changing data."""
import json
import re
import urllib.request
from html.parser import HTMLParser
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
DATA = ROOT / "src/data/offers.json"


class LeafletText(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.depth = 0
        self.parts = []
        self.blocks = []

    def handle_starttag(self, tag, attrs):
        if tag != "div":
            return
        if self.depth:
            self.depth += 1
        elif "blind" in dict(attrs).get("class", "").split():
            self.depth = 1
            self.parts = []

    def handle_endtag(self, tag):
        if tag == "div" and self.depth:
            self.depth -= 1
            if not self.depth:
                self.blocks.append(" ".join(self.parts))

    def handle_data(self, data):
        if self.depth:
            self.parts.append(data)


def main():
    data = json.loads(DATA.read_text(encoding="utf-8"))
    url = data["source"]["url"]
    if not url.startswith("https://emile.emarteveryday.co.kr/"):
        raise ValueError("공식 전단 도메인을 확인해 주세요.")
    request = urllib.request.Request(url, headers={"User-Agent": "Aljja-SourceCheck/1.0"})
    with urllib.request.urlopen(request, timeout=45) as response:
        raw = response.read(12_000_001)
    if len(raw) > 12_000_000:
        raise ValueError("전단 페이지 크기 제한을 넘었습니다.")
    parser = LeafletText()
    parser.feed(raw.decode("utf-8"))
    block = next((b for b in parser.blocks if "광고기간:" in b), "")
    block = re.sub(r"\s+", " ", block)
    if not block:
        raise ValueError("전단 본문을 찾지 못했습니다. 페이지 구조를 확인해 주세요.")
    failures = []
    for offer in data["offers"]:
        start = block.find(offer["evidenceName"])
        excerpt = block[start:start + 160] if start >= 0 else ""
        if not all(f"{amount:,}원" in excerpt for amount in offer["evidenceAmounts"]):
            failures.append(offer["id"])
    if failures:
        raise ValueError("상품명 또는 가격 재확인 필요: " + ", ".join(failures))
    print(f"전단 상품명·가격 {len(data['offers'])}건 확인. 기간·조건·점포 적용은 원문에서 별도 검토하세요.")


if __name__ == "__main__":
    main()
