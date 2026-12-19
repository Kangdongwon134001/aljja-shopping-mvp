const { readFileSync } = require('node:fs');
const { join } = require('node:path');
const { runInNewContext } = require('node:vm');
const { test } = require('node:test');
const assert = require('node:assert/strict');

const html = readFileSync(join(__dirname, 'web-economics.html'), 'utf8');
const script = html.match(/<script id="economics-model">([\s\S]*?)<\/script>/)[1];
const context = {};
runInNewContext(script, context);
const E = context.AljaEconomics;
const model = overrides => ({ ...E.defaults, ...overrides });
const near = (actual, expected) => assert.ok(Math.abs(actual - expected) < 0.01, `${actual} != ${expected}`);

test('base web revenue, costs and acquisition', () => {
  const r = E.calculate(model());
  near(r.eligible, 78000); near(r.revenues.ads, 39000); near(r.revenues.affiliate, 13500);
  near(r.cost, 1708833.333333); near(r.profit, -1656333.333333);
  assert.equal(E.trafficBreakEven(model()), null);
});
test('store subscriptions and churn replacement', () => {
  const r = E.calculate(model({ mode: 'stores' }));
  near(r.revenues.extraRevenue, 2400000); near(r.costs.payment, 89760);
  near(r.costs.support, 300000); near(r.costs.sales, 150000);
  near(r.profit, 195573.333333); assert.equal(E.storeBreakEven(model()), 72);
  assert.ok(E.calculate(model({ mode: 'stores', stores: 71 })).profit < 0);
  assert.ok(E.calculate(model({ mode: 'stores', stores: 72 })).profit > 0);
});
test('infrastructure, map units and no ads approval', () => {
  near(E.maps(model({ map: 'naver' }), 10000).won, 500000);
  near(E.maps(model({ map: 'google' }), 10000).won, 4130000);
  near(E.calculate(model({ adApproved: 0 })).revenues.ads, 0);
  near(E.cloud(model(), 10000).won, 7000);
});
test('alternative models and adverse cases', () => {
  near(E.calculate(model({ mode: 'stores', storeHours: .5 })).profit, -104426.666667);
  near(E.calculate(model({ mode: 'stores', map: 'naver' })).profit, -304426.666667);
  near(E.calculate(model({ mode: 'premium' })).profit, -1450886.666667);
  near(E.calculate(model({ mode: 'market' })).profit, -2008166.666667);
  near(E.calculate(model({ mode: 'b2b' })).profit, 468666.666667);
  const n = E.trafficBreakEven(model({ sessions: 6, pages: 5, eligible: .8, rpm: 1500, clickRate: .1, conversion: .04, order: 35000, churn: .01 }));
  assert.ok(n > 10000 && n < 1000000);
});
