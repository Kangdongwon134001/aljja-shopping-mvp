"""Collect public Apple search metadata for a bounded multilingual market scan.

This is discovery evidence. Keyword signals do not establish implemented features.
Descriptions and artwork are never written to disk.
"""
import argparse
import csv
import json
import time
from collections import defaultdict
from datetime import datetime, timezone
from pathlib import Path
from urllib.error import HTTPError, URLError
from urllib.parse import urlencode
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
CACHE = ROOT / ".local/global-research/queries.jsonl"
OUT = ROOT / "docs/research"

LANG = {
    "en": ["grocery price comparison", "grocery shopping list compare stores", "supermarket weekly flyers"],
    "ko": ["마트 장보기 가격 비교", "장바구니 매장 가격 비교", "마트 전단 할인"],
    "ja": ["スーパー 価格 比較", "買い物リスト 店舗 価格比較", "スーパー チラシ 特売"],
    "zh": ["超市 商品 价格 比较", "购物清单 超市 比价", "超市 促销 传单"],
    "zhh": ["超市 格價 比較", "購物清單 超市 價格", "超市 優惠 傳單"],
    "de": ["Supermarkt Preise vergleichen", "Einkaufsliste Preisvergleich", "Supermarkt Angebote Prospekte"],
    "fr": ["comparateur prix supermarché", "liste courses comparer magasins", "catalogues promotions supermarché"],
    "es": ["comparar precios supermercados", "lista compra comparar tiendas", "folletos ofertas supermercado"],
    "pt": ["comparar preços supermercado", "lista compras comparar mercados", "ofertas folhetos supermercado"],
    "it": ["confronta prezzi supermercati", "lista spesa confronto negozi", "volantini offerte supermercato"],
    "nl": ["supermarkt prijzen vergelijken", "boodschappenlijst prijs vergelijken", "supermarkt aanbiedingen folders"],
    "sv": ["jämför matpriser", "inköpslista jämför butiker", "matbutik reklam erbjudanden"],
    "no": ["sammenligne matpriser", "handleliste sammenligne butikker", "mat tilbud kundeavis"],
    "da": ["sammenlign dagligvarepriser", "indkøbsliste sammenlign butikker", "tilbudsavis supermarked"],
    "fi": ["ruokakauppa hintavertailu", "ostoslista vertaile kauppoja", "ruokakauppa tarjoukset"],
    "pl": ["porównanie cen supermarketów", "lista zakupów porównaj ceny", "gazetki promocje sklepy"],
    "cs": ["porovnání cen supermarketů", "nákupní seznam porovnání cen", "letáky akce supermarket"],
    "hu": ["szupermarket ár összehasonlítás", "bevásárlólista ár összehasonlítás", "akciós újság boltok"],
    "tr": ["market fiyat karşılaştırma", "alışveriş listesi mağaza fiyat", "market indirim broşürleri"],
    "uk": ["порівняння цін супермаркетів", "список покупок ціни магазинів", "акції супермаркетів"],
    "he": ["השוואת מחירים סופרמרקט", "רשימת קניות השוואת מחירים", "מבצעים סופרמרקט"],
    "ar": ["مقارنة أسعار السوبر ماركت", "قائمة التسوق مقارنة الأسعار", "عروض السوبر ماركت"],
    "id": ["perbandingan harga supermarket", "daftar belanja banding harga", "promo supermarket katalog"],
    "ms": ["banding harga pasar raya", "senarai beli belah harga", "promosi pasar raya"],
    "th": ["เปรียบเทียบราคาซูเปอร์มาร์เก็ต", "รายการซื้อของ เปรียบเทียบราคา", "โปรโมชั่นซูเปอร์มาร์เก็ต"],
    "vi": ["so sánh giá siêu thị", "danh sách mua sắm so sánh giá", "khuyến mãi siêu thị"],
}
STORES = {
    **dict.fromkeys("us gb ca au nz ie in za ng ke ph sg".split(), "en"),
    **dict.fromkeys("kr".split(), "ko"), **dict.fromkeys("jp".split(), "ja"),
    **dict.fromkeys("cn".split(), "zh"), **dict.fromkeys("tw hk".split(), "zhh"),
    **dict.fromkeys("de at ch".split(), "de"), **dict.fromkeys("fr be".split(), "fr"),
    **dict.fromkeys("es mx ar cl co pe".split(), "es"), **dict.fromkeys("br pt".split(), "pt"),
    **dict.fromkeys("it".split(), "it"), **dict.fromkeys("nl".split(), "nl"),
    **dict.fromkeys("se".split(), "sv"), **dict.fromkeys("no".split(), "no"),
    **dict.fromkeys("dk".split(), "da"), **dict.fromkeys("fi".split(), "fi"),
    **dict.fromkeys("pl".split(), "pl"), **dict.fromkeys("cz".split(), "cs"),
    **dict.fromkeys("hu".split(), "hu"), **dict.fromkeys("tr".split(), "tr"),
    **dict.fromkeys("ua".split(), "uk"), **dict.fromkeys("il".split(), "he"),
    **dict.fromkeys("ae sa eg".split(), "ar"), **dict.fromkeys("id".split(), "id"),
    **dict.fromkeys("my".split(), "ms"), **dict.fromkeys("th".split(), "th"),
    **dict.fromkeys("vn".split(), "vi"),
}

# Signals are intentionally broad and are never treated as verified functionality.
SIGNALS = {
    "grocery": "grocery|groceries|supermarket|supermercado|supermarché|supermarkt|supermercato|마트|장보기|슈퍼|スーパー|買い物|超市|生鲜|生鮮|mercado|dagligvare|matbutik|matpriser|siêu thị|market|الماركت|סופרמרקט",
    "price": "price|prices|pricing|precio|precios|prix|preis|preise|preço|preços|prezzo|prezzi|가격|물가|比价|價格|价格|格價|価格|prezzo|prijzen|cena|fiyat|harga|giá|أسعار|ราคา|מחירים",
    "basket": "basket|cart|shopping list|grocery list|lista|liste|spesa|boodschappenlijst|장바구니|购物清单|購物清單|買い物リスト|handleliste|alışveriş listesi|daftar belanja|قائمة التسوق",
    "split": "split|multiple stores|two stores|several stores|dividir|repartir|mehrere läden|나눠|분할|複数店舗|跨店|不同门店|分店|chia|แบ่ง|تقسيم",
    "route": "route|routing|drive|driving|fuel|gas cost|detour|parking|移動|経路|ルート|동선|이동비|출퇴근|路线|路線|油费|fahrt|kosten der fahrt|itinéraire|trajet|ruta|percorso|مسار",
    "stock": "stock|availability|in-store availability|inventory|재고|품절|在庫|库存|庫存|disponibilidad|disponibilité|verfügbarkeit|disponibilità|estoque",
    "freshness": "updated|last checked|last updated|price history|timestamp|갱신|조사일|更新|更新时间|更新日|actualizado|mis à jour|aktualisiert|atualizado",
    "promo": "flyer|circular|sale|discount|deal|coupon|전단|할인|쿠폰|チラシ|特売|优惠|優惠|促销|ofertas|offerte|angebote|promotions|aanbiedingen|promosi",
    "unit": "unit price|per unit|per kg|price per|단위 가격|단위가격|単価|単位価格|单位价格|單位價格|precio unitario|prix au kilo|grundpreis",
    "barcode": "barcode|bar code|ean|upc|바코드|バーコード|条形码|條碼|código de barras|code-barres|strichcode",
    "receipt": "receipt|receipts|영수증|レシート|小票|收据|recibo|ticket de caisse|kassenbon",
    "location": "nearby|location|local store|near you|근처|주변|위치|近く|店舗|附近|周边|cerca|près de|nähe|sekitar",
    "delivery": "delivery|delivery fee|pickup|배송|배달|配送|配達|送货|配送|entrega|livraison|lieferung|penghantaran",
}
WORDS = {key: tuple(word.casefold() for word in values.split("|")) for key, values in SIGNALS.items()}


def now():
    return datetime.now(timezone.utc).isoformat(timespec="seconds")


def signals(text):
    text = text.casefold()
    return [key for key, words in WORDS.items() if any(word in text for word in words)]


def request_url(country, term):
    return "https://itunes.apple.com/search?" + urlencode({"term": term, "country": country, "entity": "software", "limit": 50})


def collect(limit=None):
    CACHE.parent.mkdir(parents=True, exist_ok=True)
    completed = {(r["country"], r["term"]) for r in read_cache() if r["status"] == "ok"}
    count = 0
    with CACHE.open("a", encoding="utf8") as out:
        for country, language in STORES.items():
            for term in LANG[language]:
                if (country, term) in completed:
                    continue
                if limit is not None and count >= limit:
                    return
                url = request_url(country, term)
                record = {"country": country, "term": term, "url": url, "at_utc": now()}
                try:
                    req = Request(url, headers={"User-Agent": "AljjaAcademicResearch/1.0"})
                    with urlopen(req, timeout=30) as response:
                        payload = json.load(response)
                    apps = []
                    for app in payload.get("results", []):
                        if not app.get("trackId") or not app.get("trackViewUrl"):
                            continue
                        tags = signals((app.get("trackName") or "") + " " + (app.get("description") or ""))
                        if "grocery" not in tags or not ({"price", "promo", "basket"} & set(tags)):
                            continue
                        apps.append({"id": app["trackId"], "name": app.get("trackName", ""),
                            "seller": app.get("sellerName") or app.get("artistName", ""),
                            "url": app["trackViewUrl"], "bundle": app.get("bundleId", ""),
                            "updated": (app.get("currentVersionReleaseDate") or "")[:10], "signals": tags})
                    record.update(status="ok", returned=payload.get("resultCount", 0), apps=apps)
                except (HTTPError, URLError, TimeoutError, ValueError) as error:
                    record.update(status="error", error=str(error)[:160], apps=[], returned=0)
                    if isinstance(error, HTTPError) and error.code == 429:
                        out.write(json.dumps(record, ensure_ascii=False) + "\n"); out.flush()
                        print("Rate limited. Resume later with --collect.", flush=True)
                        return
                out.write(json.dumps(record, ensure_ascii=False) + "\n"); out.flush()
                count += 1
                print(f"{count} {country} {record['status']} {record['returned']}", flush=True)
                time.sleep(3.3)


def read_cache():
    if not CACHE.exists():
        return []
    return [json.loads(line) for line in CACHE.read_text(encoding="utf8").splitlines() if line.strip()]


def summarize(as_of="2026-12-06"):
    records = read_cache()
    latest = {(r["country"], r["term"]): r for r in records}
    apps = {}
    for r in records:
        if r["status"] != "ok":
            continue
        for app in r["apps"]:
            current = apps.setdefault(app["id"], {**app, "countries": set(), "terms": set(), "signals": set()})
            current["countries"].add(r["country"])
            current["terms"].add(r["term"])
            current["signals"].update(app["signals"])
    OUT.mkdir(parents=True, exist_ok=True)
    with (OUT / "global-search-log.csv").open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f); writer.writerow(["storefront", "query", "status", "returned", "candidates", "observed_utc", "source_url"])
        for r in latest.values():
            writer.writerow([r["country"], r["term"], r["status"], r["returned"], len(r["apps"]), r["at_utc"], r["url"]])
    eligible = {key: app for key, app in apps.items() if app["updated"] and app["updated"] <= as_of}
    with (OUT / "global-app-candidates.csv").open("w", encoding="utf-8-sig", newline="") as f:
        writer = csv.writer(f); writer.writerow(["app_id", "name", "seller", "bundle", "storefronts", "queries", "keyword_signals_unverified", "source_url", "version_date"])
        for app in sorted(eligible.values(), key=lambda x: x["id"]):
            writer.writerow([app["id"], app["name"], app["seller"], app["bundle"], ",".join(sorted(app["countries"])),
                " | ".join(sorted(app["terms"])), ",".join(sorted(app["signals"])), app["url"], app["updated"]])
    summary = {"planned_queries": sum(len(LANG[lang]) for lang in STORES.values()), "storefronts_planned": len(STORES),
        "queries_recorded": len(latest), "queries_ok": sum(r["status"] == "ok" for r in latest.values()),
        "queries_failed": sum(r["status"] != "ok" for r in latest.values()),
        "storefronts_ok": len({r["country"] for r in latest.values() if r["status"] == "ok"}),
        "unique_app_candidates": len(eligible), "discovered_before_date_filter": len(apps),
        "excluded_by_version_date": len(apps) - len(eligible), "reference_date": as_of,
        "returned_before_filter": sum(r["returned"] for r in latest.values())}
    (OUT / "global-search-summary.json").write_text(json.dumps(summary, ensure_ascii=False, indent=2) + "\n", encoding="utf8")
    print(json.dumps(summary, ensure_ascii=False), flush=True)


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--collect", action="store_true")
    parser.add_argument("--limit-queries", type=int)
    parser.add_argument("--as-of", default="2026-12-06", help="Exclude listings with later version dates")
    args = parser.parse_args()
    if args.collect:
        collect(args.limit_queries)
    summarize(args.as_of)
