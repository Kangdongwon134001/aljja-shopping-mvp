import { readFileSync } from "node:fs";
import { performance } from "node:perf_hooks";
import { createProductSearch, normalizeSearch } from "../src/search.ts";

const read = path => JSON.parse(readFileSync(new URL(path, import.meta.url), "utf8"));
const catalog = read("../public/data/catalog.json");
const cases = read("../tests/search-cases.json");
const search = createProductSearch(catalog.products);
for (const [query] of cases) search(query);
const misses = cases.filter(([query, expected]) =>
  !search(query).slice(0, 3).some(p => normalizeSearch(p.name).includes(normalizeSearch(expected))));
const durations = [];
for (let round = 0; round < 10; round++) for (const [query] of cases) {
  const start = performance.now();
  search(query);
  durations.push(performance.now() - start);
}
durations.sort((a, b) => a - b);
const percentile = p => Number(durations[Math.min(durations.length - 1, Math.ceil(p * durations.length) - 1)].toFixed(2));
console.log(JSON.stringify({
  catalogDate: catalog.observedDate, products: catalog.products.length, queries: cases.length,
  top3Matches: cases.length - misses.length, top3Accuracy: Number((1 - misses.length / cases.length).toFixed(4)),
  timingMs: { p50: percentile(.5), p95: percentile(.95), max: percentile(1) },
  measurement: "Node.js, warm index, 10 rounds; manually labeled queries from the initial survey",
  misses: misses.map(([query]) => query),
}, null, 2));

