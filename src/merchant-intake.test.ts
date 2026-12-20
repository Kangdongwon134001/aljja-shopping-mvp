import { describe, expect, it } from "vitest";
import { makeMerchantEvent, merchantCsvTemplate, merchantFeedBase, MERCHANT_FIELDS, parseMerchantCsv, type MerchantInput } from "./merchant-intake";

const pairs = [{ storeId: "s1", productId: "p1" }];
const now = Date.parse("2026-12-06T12:00:00+09:00");
const input: MerchantInput = { ...pairs[0], price: "2970", stock: "available", observedAt: "2026-12-06T11:59:00+09:00" };

describe("merchant intake", () => {
  it("creates independent price and stock timestamps for the feed", () => {
    expect(makeMerchantEvent(input, pairs, "event-1", now)).toMatchObject({ event_id: "event-1", store_id: "s1",
      product_id: "p1", price_krw: "2970", price_basis: "unconditional_unit", conditions: "",
      price_observed_at: "2026-12-06T02:59:00.000Z", stock_status: "available", stock_observed_at: "2026-12-06T02:59:00.000Z" });
    expect(makeMerchantEvent({ ...input, price: "", stock: "out" }, pairs, "e2", now))
      .toMatchObject({ price_krw: "", price_basis: "", price_observed_at: "", stock_status: "out" });
    expect(makeMerchantEvent({ ...input, stock: "" }, pairs, "e3", now))
      .toMatchObject({ stock_status: "", stock_observed_at: "" });
  });
  it("rejects unapproved pairs, bad IDs and empty events", () => {
    expect(() => makeMerchantEvent({ ...input, storeId: "s2" }, pairs, "e1", now)).toThrow();
    expect(() => makeMerchantEvent(input, pairs, "bad id", now)).toThrow();
    expect(() => makeMerchantEvent({ ...input, price: "", stock: "" }, pairs, "e1", now)).toThrow();
  });
  it.each(["0", "-1", "1.5", "1e3", "100000001", "NaN"])("rejects invalid price %s", price => {
    expect(() => makeMerchantEvent({ ...input, price }, pairs, "e1", now)).toThrow();
  });
  it("rejects invalid and future observation times", () => {
    for (const observedAt of ["", "invalid", "2026-12-06T12:00:01+09:00"])
      expect(() => makeMerchantEvent({ ...input, observedAt }, pairs, "e1", now)).toThrow();
  });
  it("permits a same-origin or configured HTTPS snapshot endpoint", () => {
    const page = "http://127.0.0.1:5173/?mode=merchant";
    expect(merchantFeedBase("/partner-feed/snapshot", page)).toBe("http://127.0.0.1:5173/partner-feed");
    expect(merchantFeedBase("https://example.org/api/snapshot", page)).toBe("https://example.org/api");
    for (const endpoint of [undefined, "http://example.org/snapshot", "https://user:pass@example.org/snapshot", "/snapshot?token=x", "/other"])
      expect(merchantFeedBase(endpoint, page)).toBeNull();
  });
  it("validates CSV with independent timestamps and rejects unapproved or conditional rows", () => {
    const header = MERCHANT_FIELDS.join(",");
    const line = 'e1,s1,p1,2970,unconditional_unit,,2026-12-06T11:59:00+09:00,available,2026-12-06T11:58:00+09:00';
    expect(parseMerchantCsv("\uFEFF" + header + "\r\n" + line + "\r\n", pairs, now)[0])
      .toMatchObject({ event_id: "e1", price_krw: "2970", stock_status: "available" });
    for (const bad of [line.replace("s1", "s2"), line.replace("unconditional_unit", "bundle"),
      line.replace("11:59", "12:01"), line + "\n" + line, line + '"'])
      expect(() => parseMerchantCsv(header + "\n" + bad, pairs, now)).toThrow();
  });
  it("generates a header and one blank row for each allowed pair", () => {
    expect(merchantCsvTemplate(pairs, () => "e1")).toBe(MERCHANT_FIELDS.join(",") + "\r\ne1,s1,p1,,,,,,\r\n");
  });
});
