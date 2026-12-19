import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";
import { chromium } from "@playwright/test";

const root = resolve("dist");
const prefix = "/aljja-shopping-mvp/";
const mime = { ".html": "text/html; charset=utf-8", ".js": "text/javascript",
  ".css": "text/css", ".json": "application/json", ".svg": "image/svg+xml",
  ".png": "image/png", ".webp": "image/webp", ".woff2": "font/woff2", ".webmanifest": "application/manifest+json" };
const server = createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url, "http://localhost").pathname);
    if (!path.startsWith(prefix)) { res.writeHead(404).end(); return; }
    const file = resolve(root, path.slice(prefix.length) || "index.html");
    if (!file.startsWith(root + sep)) { res.writeHead(403).end(); return; }
    const body = await readFile(file);
    res.writeHead(200, { "Content-Type": mime[extname(file)] || "application/octet-stream" }).end(body);
  } catch { res.writeHead(404).end(); }
});
await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
const address = server.address();
const browser = await chromium.launch(process.env.PLAYWRIGHT_CHROME === "1" ? { channel: "chrome" } : {});
try {
  const context = await browser.newContext();
  await context.route("https://**/*", route => route.abort());
  const page = await context.newPage();
  await page.goto("http://127.0.0.1:" + address.port + prefix, { waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "장보기 계획" }).waitFor();
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.getByRole("heading", { name: "장보기 계획" }).waitFor();
  await page.getByRole("button", { name: "상품 고르기" }).click();
  const search = page.getByRole("combobox", { name: "상품명 검색" });
  await search.fill("너구리");
  await page.getByRole("listbox", { name: "상품 검색 결과" }).getByRole("option").first().waitFor();
  await search.press("Enter");
  const picker = page.getByRole("dialog", { name: "상품 고르기" });
  const image = picker.locator(".photo-generated img").first();
  await image.scrollIntoViewIfNeeded();
  await image.evaluate(element => element.decode());
  await picker.getByRole("button", { name: /선택 완료/ }).click();
  const historical = page.getByLabel("지난 조사 가격 포함");
  if (await historical.isVisible()) await historical.check();
  await page.getByRole("button", { name: "비교 결과 보기" }).click();
  await page.getByText(/왕복 도로망 추정/).waitFor();
  console.log("Pages subpath, service worker, offline search, packaging and road calculation: passed");
  await context.close();
} finally {
  await browser.close();
  await new Promise(resolve => server.close(resolve));
}

