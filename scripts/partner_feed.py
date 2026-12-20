"""Local, permission-scoped partner feed pilot with authenticated writes."""
import argparse
import csv
import hashlib
import hmac
import io
import json
import os
import re
import sqlite3
import time
from contextlib import nullcontext
from datetime import datetime, timezone
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parents[1]
FIELDS = ["event_id", "store_id", "product_id", "price_krw", "price_basis", "conditions",
          "price_observed_at", "stock_status", "stock_observed_at"]
PRICE_TTL = 24 * 60 * 60 * 1000
STOCK_TTL = 15 * 60 * 1000
IDENTIFIER = re.compile(r"[A-Za-z0-9_.:-]{1,120}\Z")
SCHEMA = """
CREATE TABLE IF NOT EXISTS events (
  partner_id TEXT NOT NULL, event_id TEXT NOT NULL, payload_hash TEXT NOT NULL,
  store_id TEXT NOT NULL, product_id TEXT NOT NULL, received_ms INTEGER NOT NULL,
  price_at INTEGER, price INTEGER, stock_at INTEGER, stock TEXT,
  PRIMARY KEY (partner_id, event_id)
);
CREATE INDEX IF NOT EXISTS price_lookup ON events(partner_id, store_id, product_id, price_at DESC);
CREATE INDEX IF NOT EXISTS stock_lookup ON events(partner_id, store_id, product_id, stock_at DESC);
CREATE INDEX IF NOT EXISTS partner_recent ON events(partner_id, received_ms DESC);
"""


def now_ms():
    return int(time.time() * 1000)


def parse_time(value, now):
    try:
        dt = datetime.fromisoformat(value.replace("Z", "+00:00"))
        if dt.tzinfo is None or dt.utcoffset() is None:
            raise ValueError
        stamp = int(dt.timestamp() * 1000)
        if stamp <= 0 or stamp > now:
            raise ValueError
        return stamp
    except (ValueError, OverflowError, OSError) as error:
        raise ValueError("시간대가 있는 과거 또는 현재 시각이 필요합니다") from error


def iso(stamp):
    return datetime.fromtimestamp(stamp / 1000, timezone.utc).isoformat(timespec="milliseconds") if stamp else None


def load_access(path, root=ROOT):
    access = json.loads(path.read_text(encoding="utf8"))
    if not isinstance(access, dict) or access.get("schemaVersion") != 1 or not isinstance(access.get("partners"), list):
        raise ValueError("허용 목록 형식이 올바르지 않습니다")
    catalog = json.loads((root / "public/data/catalog.json").read_text(encoding="utf8"))
    places = json.loads((root / "public/data/places.json").read_text(encoding="utf8"))
    stores = {s["id"] for s in catalog["stores"]} | {s["id"] for s in places["places"]}
    products = {p["id"] for p in catalog["products"]}
    partners, owners = {}, {}
    for entry in access["partners"]:
        if not isinstance(entry, dict):
            raise ValueError("제휴 허용 목록 항목 형식이 올바르지 않습니다")
        pid, name, ref = entry.get("id"), entry.get("publicName"), entry.get("authorizationRef")
        if not isinstance(pid, str) or not IDENTIFIER.fullmatch(pid) or pid in partners:
            raise ValueError("제휴 ID가 없거나 중복입니다")
        if not isinstance(name, str) or not name.strip() or len(name) > 80 or not isinstance(ref, str) or not ref.strip():
            raise ValueError("공개 출처명과 이용 허가 근거가 필요합니다")
        if not isinstance(entry.get("pairs"), list) or not entry["pairs"]:
            raise ValueError("허용 매장·상품 쌍이 필요합니다")
        pairs = set()
        for pair in entry["pairs"]:
            if not isinstance(pair, dict):
                raise ValueError("매장·상품 쌍 형식이 올바르지 않습니다")
            key = (pair.get("storeId"), pair.get("productId"))
            if not all(isinstance(x, str) for x in key):
                raise ValueError("매장·상품 ID는 문자열이어야 합니다")
            if key[0] not in stores or key[1] not in products or key in owners:
                raise ValueError("알 수 없거나 중복된 매장·상품 쌍입니다")
            owners[key] = pid
            pairs.add(key)
        partners[pid] = {"name": name.strip(), "pairs": pairs}
    if len(owners) > 10000:
        raise ValueError("파일럿 허용 목록은 10,000쌍까지 지원합니다")
    return partners, owners


def parse_event(row, now):
    event, store, product = (row[k] for k in FIELDS[:3])
    if not all(IDENTIFIER.fullmatch(x) for x in (event, store, product)):
        raise ValueError("이벤트·매장·상품 ID 형식을 확인하세요")
    amount, basis, conditions = (row[k] for k in ("price_krw", "price_basis", "conditions"))
    price_time, stock, stock_time = (row[k] for k in ("price_observed_at", "stock_status", "stock_observed_at"))
    if not price_time and (amount or basis or conditions):
        raise ValueError("가격 변경 시각이 필요합니다")
    if amount:
        if not re.fullmatch(r"[0-9]+", amount) or not 1 <= int(amount) <= 100000000:
            raise ValueError("가격은 양의 원 단위 정수여야 합니다")
        if basis != "unconditional_unit" or conditions:
            raise ValueError("조건 없는 단품 가격만 반영할 수 있습니다")
    elif basis or conditions:
        raise ValueError("가격 철회 시 가격 조건을 비우세요")
    if bool(stock) != bool(stock_time) or (stock and stock not in {"available", "out", "unknown"}):
        raise ValueError("재고 상태와 확인 시각을 함께 입력하세요")
    if not price_time and not stock_time:
        raise ValueError("가격 또는 재고 변경이 필요합니다")
    return {"event": event, "store": store, "product": product,
            "price_at": parse_time(price_time, now) if price_time else None,
            "price": int(amount) if amount else None,
            "stock_at": parse_time(stock_time, now) if stock_time else None, "stock": stock or None}


def import_csv(db, access_path, partner, csv_path, now=None, root=ROOT):
    now = now_ms() if now is None else now
    partners, owners = load_access(access_path, root)
    if partner not in partners:
        raise ValueError("허용 목록에 없는 제휴 ID입니다")
    events = []
    with (csv_path.open(encoding="utf-8-sig", newline="") if isinstance(csv_path, Path)
          else nullcontext(csv_path)) as stream:
        reader = csv.DictReader(stream)
        if reader.fieldnames != FIELDS:
            raise ValueError("CSV 열 이름과 순서를 확인하세요")
        for line, raw in enumerate(reader, 2):
            try:
                if None in raw or any(v is None for v in raw.values()):
                    raise ValueError("CSV 열 수가 다릅니다")
                event = parse_event({k: v.strip() for k, v in raw.items()}, now)
                if owners.get((event["store"], event["product"])) != partner:
                    raise ValueError("허용되지 않은 매장·상품 쌍입니다")
                events.append(event)
            except ValueError as error:
                raise ValueError(f"{line}행 · {error}") from error
    db.parent.mkdir(parents=True, exist_ok=True)
    inserted = duplicates = 0
    with sqlite3.connect(db) as conn:
        conn.executescript(SCHEMA)
        conn.execute("BEGIN IMMEDIATE")
        for e in events:
            digest = hashlib.sha256(json.dumps(e, sort_keys=True, ensure_ascii=False).encode()).hexdigest()
            prior = conn.execute("SELECT payload_hash FROM events WHERE partner_id=? AND event_id=?", (partner, e["event"])).fetchone()
            if prior:
                if prior[0] != digest:
                    raise ValueError("같은 이벤트 ID에 다른 내용이 있습니다")
                duplicates += 1
                continue
            for clock, value in (("price_at", "price"), ("stock_at", "stock")):
                if e[clock] is None:
                    continue
                previous = conn.execute(f"SELECT {value} FROM events WHERE partner_id=? AND store_id=? AND product_id=? AND {clock}=? LIMIT 1",
                                        (partner, e["store"], e["product"], e[clock])).fetchone()
                if previous is not None and previous[0] != e[value]:
                    raise ValueError("같은 확인 시각에 충돌하는 값이 있습니다")
            conn.execute("INSERT INTO events VALUES (?,?,?,?,?,?,?,?,?,?)",
                         (partner, e["event"], digest, e["store"], e["product"], now,
                          e["price_at"], e["price"], e["stock_at"], e["stock"]))
            inserted += 1
    return {"inserted": inserted, "duplicates": duplicates}


def authenticated_partner(header, tokens):
    """Resolve a pilot write token without accepting a client-supplied partner ID."""
    if not isinstance(header, str) or not header.startswith("Bearer ") or not isinstance(tokens, dict):
        return None
    supplied = header[7:]
    for partner, token in tokens.items():
        if isinstance(partner, str) and IDENTIFIER.fullmatch(partner) and isinstance(token, str) and len(token) >= 32:
            if hmac.compare_digest(supplied.encode("utf8"), token.encode("utf8")):
                return partner
    return None


def import_events(db, access, partner, body, root=ROOT):
    if not isinstance(body, dict) or set(body) != {"events"} or not isinstance(body["events"], list) or not 1 <= len(body["events"]) <= 1000:
        raise ValueError("이벤트 1~1,000건이 필요합니다")
    stream = io.StringIO(newline="")
    writer = csv.DictWriter(stream, fieldnames=FIELDS, lineterminator="\n")
    writer.writeheader()
    for row in body["events"]:
        if not isinstance(row, dict) or set(row) != set(FIELDS) or any(
            not isinstance(v, str) or len(v) > 200 for v in row.values()
        ):
            raise ValueError("이벤트 필드 형식이 올바르지 않습니다")
        writer.writerow(row)
    stream.seek(0)
    return import_csv(db, access, partner, stream, root=root)


def snapshot(db, access_path, now=None, root=ROOT):
    now = now_ms() if now is None else now
    partners, owners = load_access(access_path, root)
    records = {}
    if not db.exists():
        raise ValueError("먼저 허용된 자료를 가져오세요")
    with sqlite3.connect(db.resolve().as_uri() + "?mode=ro", uri=True) as conn:
        for clock, value in (("price_at", "price"), ("stock_at", "stock")):
            query = f"SELECT partner_id,store_id,product_id,{clock},{value} FROM events WHERE {clock} IS NOT NULL ORDER BY {clock} DESC"
            seen = set()
            for pid, sid, product, at, val in conn.execute(query):
                key = (sid, product)
                if owners.get(key) != pid or key in seen:
                    continue
                seen.add(key)
                record = records.setdefault(key, {"storeId": sid, "productId": product,
                    "sourceName": partners[pid]["name"], "priceKRW": None, "priceObservedAt": None,
                    "stockStatus": "unknown", "stockObservedAt": None})
                if clock == "price_at":
                    record["priceObservedAt"] = iso(at)
                    record["priceKRW"] = val if 0 <= now - at < PRICE_TTL else None
                else:
                    record["stockObservedAt"] = iso(at)
                    record["stockStatus"] = val if 0 <= now - at < STOCK_TTL else "unknown"
    return {"schemaVersion": 1, "generatedAt": iso(now), "records": list(records.values())}


def partner_status(db, access_path, partner, root=ROOT):
    partners, owners = load_access(access_path, root)
    if partner not in partners:
        raise ValueError("허용되지 않은 제공자입니다")
    pairs = partners[partner]["pairs"]
    current = [r for r in snapshot(db, access_path, root=root)["records"]
               if (r["storeId"], r["productId"]) in pairs]
    recent = []
    with sqlite3.connect(db.resolve().as_uri() + "?mode=ro", uri=True) as conn:
        for event, store, product, price, price_at, stock, stock_at in conn.execute(
            "SELECT event_id,store_id,product_id,price,price_at,stock,stock_at FROM events "
            "WHERE partner_id=? ORDER BY received_ms DESC, rowid DESC", (partner,)):
            if owners.get((store, product)) != partner:
                continue
            recent.append({"eventId": event, "storeId": store, "productId": product, "priceKRW": price,
                           "priceObservedAt": iso(price_at), "stockStatus": stock, "stockObservedAt": iso(stock_at)})
            if len(recent) == 20:
                break
    return {"allowedPairs": len(pairs), "currentPrices": sum(r["priceKRW"] is not None for r in current),
            "currentStockChecks": sum(r["stockStatus"] != "unknown" for r in current), "recent": recent}


def purge_revoked(db, access_path, partner, pair=None, root=ROOT):
    """Delete only revoked data. Caller must explicitly confirm at the CLI."""
    partners, owners = load_access(access_path, root)
    if not IDENTIFIER.fullmatch(partner) or (pair and not all(IDENTIFIER.fullmatch(x) for x in pair)):
        raise ValueError("ID 형식을 확인하세요")
    if (pair is None and partner in partners) or (pair and owners.get(pair) == partner):
        raise ValueError("먼저 허용 목록에서 해당 범위를 철회하세요")
    with sqlite3.connect(db) as conn:
        if pair:
            result = conn.execute("DELETE FROM events WHERE partner_id=? AND store_id=? AND product_id=?", (partner, *pair))
        else:
            result = conn.execute("DELETE FROM events WHERE partner_id=?", (partner,))
        return result.rowcount


def handler_for(db, access, root=ROOT):
    allowed_origins = set()
    for origin in filter(None, (value.strip() for value in os.environ.get("ALJJA_PARTNER_ALLOWED_ORIGINS", "").split(","))):
        parsed = urlsplit(origin)
        if (parsed.scheme != "https" or not parsed.hostname or parsed.username or parsed.password or
                parsed.path or parsed.query or parsed.fragment or origin != f"https://{parsed.netloc}"):
            raise ValueError("허용 출처는 경로 없는 HTTPS 주소여야 합니다")
        allowed_origins.add(origin)

    class Handler(BaseHTTPRequestHandler):
        def local_request(self):
            try:
                host_header = self.headers.get("Host", "")
                host = urlsplit("http://" + host_header).hostname
                origin = self.headers.get("Origin")
                parsed = urlsplit(origin) if origin else None
            except ValueError:
                return False
            if origin in allowed_origins:
                return True
            return host in {"127.0.0.1", "localhost", "::1"} and (
                not parsed or (parsed.scheme in {"http", "https"} and parsed.netloc.lower() == host_header.lower()))

        def cors_headers(self):
            origin = self.headers.get("Origin")
            if origin in allowed_origins:
                self.send_header("Access-Control-Allow-Origin", origin)
                self.send_header("Vary", "Origin")

        def reply(self, status, data):
            payload = json.dumps(data, ensure_ascii=False).encode("utf8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("X-Content-Type-Options", "nosniff")
            self.cors_headers()
            self.send_header("Content-Length", str(len(payload)))
            self.end_headers()
            try:
                self.wfile.write(payload)
            except ConnectionError:
                pass

        def do_OPTIONS(self):
            origin = self.headers.get("Origin")
            method = self.headers.get("Access-Control-Request-Method", "")
            headers = {h.strip().lower() for h in self.headers.get("Access-Control-Request-Headers", "").split(",") if h.strip()}
            if origin not in allowed_origins or method not in {"GET", "POST"} or not headers <= {"authorization", "content-type"}:
                self.send_error(403)
                return
            self.send_response(204)
            self.cors_headers()
            self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
            self.send_header("Access-Control-Allow-Headers", "Authorization, Content-Type")
            self.send_header("Content-Length", "0")
            self.end_headers()

        def partner(self):
            try:
                tokens = json.loads(os.environ.get("ALJJA_PARTNER_WRITE_TOKENS", "{}"))
            except json.JSONDecodeError:
                return None
            return authenticated_partner(self.headers.get("Authorization"), tokens)

        def do_GET(self):
            if not self.local_request():
                self.send_error(403)
                return
            if self.path == "/api/partner/access":
                partner = self.partner()
                if not partner:
                    self.reply(401, {"error": "등록 권한을 확인하세요"})
                    return
                try:
                    partners, _ = load_access(access, root)
                    entry = partners.get(partner)
                    if not entry:
                        self.reply(403, {"error": "허용되지 않은 제공자입니다"})
                        return
                    self.reply(200, {"name": entry["name"], "pairs": [
                        {"storeId": s, "productId": p} for s, p in sorted(entry["pairs"])]})
                except (OSError, ValueError, json.JSONDecodeError):
                    self.reply(503, {"error": "허용 목록을 읽지 못했습니다"})
                return
            if self.path == "/api/partner/history":
                partner = self.partner()
                if not partner:
                    self.reply(401, {"error": "등록 권한을 확인하세요"})
                    return
                try:
                    self.reply(200, partner_status(db, access, partner, root))
                except (OSError, ValueError, sqlite3.Error):
                    self.reply(503, {"error": "등록 현황을 읽지 못했습니다"})
                return
            if self.path != "/api/partner/snapshot":
                self.send_error(404)
                return
            try:
                data = snapshot(db, access, root=root)
            except (OSError, ValueError, sqlite3.Error, json.JSONDecodeError):
                self.send_error(503, "Feed unavailable")
                return
            self.reply(200, data)

        def do_POST(self):
            if not self.local_request():
                self.reply(403, {"error": "허용되지 않은 요청입니다"})
                return
            if self.path != "/api/partner/events":
                self.reply(404, {"error": "요청 경로를 확인하세요"})
                return
            partner = self.partner()
            if not partner:
                self.reply(401, {"error": "등록 권한을 확인하세요"})
                return
            try:
                length = int(self.headers.get("Content-Length", "0"))
                if self.headers.get("Transfer-Encoding") or not 1 <= length <= 524288 or self.headers.get_content_type() != "application/json":
                    raise ValueError("JSON 요청 크기와 형식을 확인하세요")
                self.connection.settimeout(5)
                raw = self.rfile.read(length)
                if len(raw) != length:
                    raise ValueError("요청이 중단되었습니다")
                result = import_events(db, access, partner, json.loads(raw), root=root)
                self.reply(200, result)
            except (ValueError, UnicodeError, TimeoutError) as error:
                self.reply(400, {"error": str(error) if isinstance(error, ValueError) else "요청을 확인하세요"})
            except (OSError, sqlite3.Error):
                self.reply(503, {"error": "자료를 저장하지 못했습니다"})

        def log_message(self, *_):
            pass
    return Handler


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    sub = parser.add_subparsers(dest="command", required=True)
    for name in ("import", "serve", "purge"):
        command = sub.add_parser(name)
        command.add_argument("--db", type=Path, default=ROOT / ".local/partner.sqlite3")
        command.add_argument("--access", type=Path, default=ROOT / ".local/partner-access.json")
        if name == "import":
            command.add_argument("--partner", required=True)
            command.add_argument("--file", required=True, type=Path)
        elif name == "serve":
            command.add_argument("--port", type=int, default=4193)
        else:
            command.add_argument("--partner", required=True)
            command.add_argument("--store")
            command.add_argument("--product")
            command.add_argument("--confirm", action="store_true", required=True)
    args = parser.parse_args()
    try:
        if args.command == "import":
            print(json.dumps(import_csv(args.db, args.access, args.partner, args.file)))
        elif args.command == "purge":
            if bool(args.store) != bool(args.product):
                raise ValueError("매장과 상품 ID를 함께 지정하세요")
            if not args.db.exists():
                raise ValueError("자료 저장소가 없습니다")
            pair = (args.store, args.product) if args.store else None
            print(json.dumps({"deleted": purge_revoked(args.db, args.access, args.partner, pair)}))
        else:
            load_access(args.access)
            args.db.parent.mkdir(parents=True, exist_ok=True)
            with sqlite3.connect(args.db) as connection:
                connection.executescript(SCHEMA)
            with ThreadingHTTPServer(("127.0.0.1", args.port), handler_for(args.db, args.access)) as server:
                print(f"Local partner feed listening on 127.0.0.1:{args.port}", flush=True)
                server.serve_forever()
    except (OSError, ValueError, sqlite3.Error, json.JSONDecodeError) as error:
        parser.exit(1, f"오류 · {error}\n")


if __name__ == "__main__":
    main()
