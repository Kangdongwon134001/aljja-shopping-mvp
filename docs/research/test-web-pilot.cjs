const { readFileSync } = require("node:fs");
const { join, resolve } = require("node:path");
const { runInNewContext } = require("node:vm");
const { execFileSync } = require("node:child_process");
const { test } = require("node:test");
const assert = require("node:assert/strict");
const root = resolve(__dirname, "../..");
const html = readFileSync(join(__dirname, "web-pilot.html"), "utf8");
const context = {};
runInNewContext(html.match(/<script id="pilot-model">([\s\S]*?)<\/script>/)[1], context);
const pilot = context.AljaPilot;
const plain = x => JSON.parse(JSON.stringify(x));

test("missing data and zero denominators remain unknown", () => {
  const data = pilot.template(), result = pilot.evaluate(data);
  assert.equal(result.economic_balance, null);
  assert.equal(result.page_rpm_net, null);
  data.traffic.unique_visitors = 0; data.traffic.activated_visitors = 0;
  assert.equal(pilot.evaluate(data).rates.activation.rate, null);
  data.traffic.activated_visitors = 1;
  assert.throws(() => pilot.evaluate(data));
});
test("browser and Python produce the same sample results", () => {
  const data = plain(pilot.template());
  data.period = "2026-11";
  for (const group of Object.keys(pilot.groups)) {
    data.sources[group] = "시험 집계";
    for (const key of pilot.groups[group]) data[group][key] = 0;
  }
  Object.assign(data.traffic, { unique_visitors: 100, activated_visitors: 20, retention_eligible: 10, retained_30d: 4 });
  Object.assign(data.ads, { page_views: 1000, revenue_net: 500 });
  Object.assign(data.affiliate, { matched_clicks: 10, converting_clicks: 2, revenue_net: 100 });
  Object.assign(data.stores, { qualified_contacts: 5, paid_from_contacts: 1, active_paid: 1, revenue_net: 30000 });
  Object.assign(data.finance, { hosting: 100, acquisition: 200, unpaid_owner_hours: 2, owner_hour_value: 15000,
    new_paid_activations: 2, paid_acquisition_spend: 200 });
  const python = JSON.parse(execFileSync("python", ["-c",
    "import sys,json;sys.path.insert(0,'scripts');from evaluate_web_pilot import evaluate;print(json.dumps(evaluate(json.load(sys.stdin))))"],
    { cwd: root, input: JSON.stringify(data), encoding: "utf8", env: { ...process.env, PYTHONIOENCODING: "utf-8" } }));
  const js = plain(pilot.evaluate(data));
  assert.deepEqual(js, python);
  assert.equal(js.economic_balance, 300);
});
