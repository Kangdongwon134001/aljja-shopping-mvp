import { chromium } from 'playwright';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import assert from 'node:assert/strict';

const browser = await chromium.launch({ channel: 'chrome', headless: true });
const url = new URL('web-economics.html', import.meta.url).href;
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 850 }, acceptDownloads: true });
  page.on('pageerror', error => errors.push(error.message));
  await page.goto(url);
  assert.match(await page.locator('#cards').innerText(), /1,656,333원/);
  await page.selectOption('#preset', 'stores');
  assert.match(await page.locator('#cards').innerText(), /195,573원/);
  assert.match(await page.locator('#breaks').innerText(), /72곳/);
  await page.locator('[data-key="storeHours"]').fill('0.5');
  assert.match(await page.locator('#cards').innerText(), /104,427원/);
  await page.locator('#reset').click();
  assert.match(await page.locator('#cards').innerText(), /195,573원/);
  const downloadPromise = page.waitForEvent('download');
  await page.locator('#csv').click();
  assert.equal((await downloadPromise).suggestedFilename(), 'aljja-web-economics.csv');
  await page.setViewportSize({ width: 375, height: 812 });
  assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await page.locator('#mode').focus();
  await page.keyboard.press('Home');
  await page.keyboard.press('Enter');
  assert.equal(await page.locator('#mode').inputValue(), 'network');
  assert.deepEqual(errors, []);
  console.log('Desktop, mobile, keyboard, scenario, reset and CSV checks passed.');
} finally { await browser.close(); }
