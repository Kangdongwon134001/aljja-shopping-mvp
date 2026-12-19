"""Reproduce the Siheung household scope from an official XLSX attachment."""
import argparse
import hashlib
import io
import json
import re
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path
from zipfile import ZipFile

PAGE = "https://www.siheung.go.kr/main/bbs/view.do?mId=0306020000&bIdx=191598&ptIdx=28"
ATTACHMENT = ("https://www.siheung.go.kr/cmm/fms/FileDown.do?"
              "atchFileId=4556cef9fb7de0250e9280e1e20c1ae735317f2f9dd6e5e2eb097e3ae96b664b"
              "&fileSn=3743fa93046d4584eb9e93f9fe62c66e")
NS = {"m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main"}
DEFAULT_DONGS = ("은행동", "대야동", "신천동")
LIMIT = 5_000_000


def sheet_rows(book, sheet):
    strings = []
    if "xl/sharedStrings.xml" in book.namelist():
        root = ET.fromstring(book.read("xl/sharedStrings.xml"))
        strings = ["".join(t.text or "" for t in item.findall(".//m:t", NS))
                   for item in root.findall("m:si", NS)]
    name = f"xl/worksheets/sheet{sheet}.xml"
    if book.getinfo(name).file_size > 10_000_000:
        raise ValueError("워크시트 크기 제한을 넘었습니다.")
    root = ET.fromstring(book.read(name))
    result = []
    for row in root.findall(".//m:sheetData/m:row", NS):
        cells = {}
        for cell in row.findall("m:c", NS):
            match = re.fullmatch(r"([A-Z]+)\d+", cell.get("r", ""))
            if not match:
                continue
            value = cell.findtext("m:v", default="", namespaces=NS)
            if cell.get("t") == "s" and value:
                value = strings[int(value)]
            elif cell.get("t") == "inlineStr":
                value = "".join(t.text or "" for t in cell.findall(".//m:t", NS))
            cells[match[1]] = value.strip()
        result.append(cells)
    return result


def integer(value):
    if not re.fullmatch(r"[\d,]+", value):
        raise ValueError("인구 또는 세대수 형식이 변경되었습니다.")
    return int(value.replace(",", ""))


def analyze(raw, dongs=DEFAULT_DONGS):
    if len(raw) > LIMIT:
        raise ValueError("파일 크기 제한을 넘었습니다.")
    with ZipFile(io.BytesIO(raw)) as book:
        population = sheet_rows(book, 1)
        households = sheet_rows(book, 2)
    if not any(row.get("K") == "세대수" for row in population[:7]):
        raise ValueError("첫 시트의 세대수 열을 확인할 수 없습니다.")
    if not any(row.get("E") == "1인" for row in households[:8]):
        raise ValueError("두 번째 시트의 1인 세대 열을 확인할 수 없습니다.")
    period = next((re.search(r"\d{4}\.\d{2}", row.get("C", "")).group()
                   for row in population[:7] if re.search(r"\d{4}\.\d{2}", row.get("C", ""))), None)
    if not period:
        raise ValueError("자료 기준월을 확인할 수 없습니다.")
    pop = {row.get("B"): row for row in population if row.get("B") == "시흥시" or
           row.get("B", "").endswith("동")}
    one = {row.get("B"): row for row in households if row.get("B") == "합계" or
           row.get("B", "").endswith("동")}
    if "시흥시" not in pop or "합계" not in one or any(d not in pop or d not in one for d in dongs):
        raise ValueError("요청한 행정동이나 시 전체 행을 찾을 수 없습니다.")
    def values(p, h):
        result = {"residents": integer(p["D"]), "households": integer(p["K"]),
                  "one_person_households": integer(h["E"])}
        if result["households"] != integer(h["D"]) or result["one_person_households"] > result["households"]:
            raise ValueError("세대수 교차 검증에 실패했습니다.")
        return result
    city = values(pop["시흥시"], one["합계"])
    areas = {d: values(pop[d], one[d]) for d in dict.fromkeys(dongs)}
    total = {key: sum(a[key] for a in areas.values()) for key in city}
    return {"kind": "official_household_counts", "period": period, "source": PAGE, "attachment": ATTACHMENT,
            "sha256": hashlib.sha256(raw).hexdigest(), "city": city, "areas": areas, "area_total": total,
            "limitations": ["주민등록 세대 기준이며 실제 장보기 이용자 수가 아닙니다.",
                            "선택 행정동은 앱의 직선 반경과 일치하지 않습니다.",
                            "첨부 자료의 이용 조건을 확인하고 출처를 표시하세요."]}


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--input", type=Path, help="시흥시 공식 XLSX 파일")
    parser.add_argument("--dong", action="append", help="행정동명, 여러 번 지정 가능")
    parser.add_argument("--output", type=Path)
    args = parser.parse_args()
    if args.input:
        raw = args.input.read_bytes()
    else:
        with urllib.request.urlopen(ATTACHMENT, timeout=30) as response:
            raw = response.read(LIMIT + 1)
    result = analyze(raw, args.dong or DEFAULT_DONGS)
    content = json.dumps(result, ensure_ascii=False, indent=2) + "\n"
    if args.output:
        args.output.parent.mkdir(parents=True, exist_ok=True)
        args.output.write_text(content, encoding="utf8")
    else:
        print(content, end="")


if __name__ == "__main__":
    main()
