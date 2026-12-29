import puppeteer from 'puppeteer-core';
import { mkdirSync } from 'node:fs';
import { resolve } from 'node:path';

const url = process.env.TLC_URL || 'http://127.0.0.1:8080/index.html?debug=1&autostart=1&count=40&mode=courtyard';
const outDir = process.env.TLC_SHOTS || resolve('docs/screenshots');
mkdirSync(outDir, { recursive: true });

const chrome = process.env.CHROME_PATH || '/usr/local/bin/google-chrome';

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: 'new',
  args: [
    '--no-sandbox',
    '--disable-gpu-sandbox',
    '--use-gl=angle',
    '--enable-webgl',
    '--ignore-gpu-blocklist',
    '--enable-unsafe-swiftshader',
    '--window-size=1280,720'
  ]
});

const page = await browser.newPage();
await page.setViewport({ width: 1280, height: 720 });
const errors = [];
page.on('pageerror', (err) => errors.push(String(err)));
page.on('console', (msg) => {
  if (msg.type() === 'error') errors.push(msg.text());
});

await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30000 });
await page.waitForFunction(() => window.__LAST_COUNTY__ && window.__LAST_COUNTY__.ready, { timeout: 15000 });
await new Promise((r) => setTimeout(r, 1500));

const vrVisible = await page.$eval('#btn-vr-hud', (el) => {
  const style = getComputedStyle(el);
  return style.display !== 'none' && style.visibility !== 'hidden' && el.offsetParent !== null;
});
const bootVr = await page.$('#btn-vr');
if (!bootVr) errors.push('Enter VR button missing');
if (!vrVisible) errors.push('Enter VR HUD button not visible after autostart');

const diagVisible = await page.$eval('#diag', (el) => !el.classList.contains('hidden'));
if (!diagVisible) errors.push('Diagnostics overlay hidden');

const counts = [10, 20, 40, 60];
const measurements = [];
for (const count of counts) {
  await page.click(`#btn-crowd-${count}`);
  await new Promise((r) => setTimeout(r, 900));
  const stats = await page.evaluate(() => window.__LAST_COUNTY__.stats());
  measurements.push({ count, ...stats });
  if (stats.zombies !== count) errors.push(`Expected ${count} zombies, got ${stats.zombies}`);
}

await page.click('#btn-crowd-40');
await new Promise((r) => setTimeout(r, 800));
await page.screenshot({ path: resolve(outDir, 'crowd-40.png') });

await page.click('#btn-lineup');
await new Promise((r) => setTimeout(r, 800));
await page.screenshot({ path: resolve(outDir, 'six-appearances.png') });

const triangles = await page.evaluate(() => window.__LAST_COUNTY__.triangleReport());
const fpsText = await page.$eval('#diag-fps', (el) => el.textContent);
const drawsText = await page.$eval('#diag-draws', (el) => el.textContent);

await browser.close();

const result = {
  errors,
  vrVisible,
  diagVisible,
  fpsText,
  drawsText,
  measurements,
  triangles
};
console.log(JSON.stringify(result, null, 2));
if (errors.length) process.exit(1);
