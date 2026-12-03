// Renders card.html to nazi-public/og.jpg (the link preview) and the home-screen icons.
// Needs a headless Chromium: `npm i puppeteer-core @sparticuz/chromium` somewhere and run with NODE_PATH pointing there.
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import chromium from '@sparticuz/chromium';
import puppeteer from 'puppeteer-core';

const here = dirname(fileURLToPath(import.meta.url));
const out = join(here, '../../nazi-public');
const browser = await puppeteer.launch({ args: chromium.args, executablePath: await chromium.executablePath(), headless: true });
const page = await browser.newPage();
await page.setViewport({ width: 1200, height: 630 });
await page.goto('file://' + join(here, 'card.html'), { waitUntil: 'load' });
await page.evaluate(() => document.fonts.ready);
await page.screenshot({ path: join(out, 'og.jpg'), type: 'jpeg', quality: 86 });
await page.evaluate(() => document.body.classList.add('is-icon'));
for (const size of [512, 192, 180]) {
  await page.setViewport({ width: 512, height: 512, deviceScaleFactor: size / 512 });
  await page.screenshot({ path: join(out, size === 180 ? 'apple-touch-icon.png' : `icon-${size}.png`), type: 'png' });
}
await browser.close();
console.log('og.jpg and icons written to nazi-public/');
