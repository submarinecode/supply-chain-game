// Headless playthrough. Saves desktop and phone screenshots.
// Usage: node tests/browser.mjs

import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outDir = '/opt/cursor/artifacts';
const chrome = process.env.CHROME || '/usr/bin/google-chrome-stable';

const TYPES = {
  '.html': 'text/html',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.svg': 'image/svg+xml',
  '.json': 'application/json',
};

function serve() {
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, 'http://127.0.0.1');
    const rel = decodeURIComponent(url.pathname === '/' ? '/index.html' : url.pathname);
    const file = path.join(root, path.normalize(rel));
    if (!file.startsWith(root) || !fs.existsSync(file) || fs.statSync(file).isDirectory()) {
      res.writeHead(404);
      res.end('not found');
      return;
    }
    res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] || 'application/octet-stream' });
    fs.createReadStream(file).pipe(res);
  });
  return new Promise((resolve) => {
    server.listen(0, '127.0.0.1', () => resolve(server));
  });
}

async function frames(page) {
  await page.evaluate(() => new Promise((resolve) => {
    requestAnimationFrame(() => requestAnimationFrame(resolve));
  }));
}

async function tap(page, key) {
  await page.keyboard.press(key);
  await frames(page);
}

async function untilChange(page, key, kind) {
  const before = await page.evaluate((which) => {
    const s = window.__SCG;
    return which === 'intro' ? `${s.mode}:${s.introPage}` : `${s.mode}:${s.week}:${s.debriefPage}`;
  }, kind);
  await page.keyboard.press(key);
  await page.waitForFunction((prev, which) => {
    const s = window.__SCG;
    const now = which === 'intro' ? `${s.mode}:${s.introPage}` : `${s.mode}:${s.week}:${s.debriefPage}`;
    return now !== prev;
  }, { timeout: 2000 }, before, kind);
}

async function shot(page, name) {
  await new Promise((r) => setTimeout(r, 180));
  const file = path.join(outDir, name);
  await page.screenshot({ path: file });
  const painted = await page.evaluate(() => {
    const canvas = document.getElementById('top');
    const ctx = canvas.getContext('2d');
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    let diff = 0;
    const first = data[0] + data[1] * 3 + data[2] * 5;
    for (let i = 0; i < data.length; i += 16 * 4) {
      const v = data[i] + data[i + 1] * 3 + data[i + 2] * 5;
      if (v !== first) diff += 1;
    }
    return diff;
  });
  if (painted < 8) throw new Error(`${name} looks blank`);
  return file;
}

async function playTo(page, { shootGameplay, shootDebrief }) {
  await page.keyboard.press('Enter');
  await page.waitForFunction(() => window.__SCG.mode === 'intro' && window.__SCG.introPage === 0);
  for (let i = 0; i < 3; i += 1) await untilChange(page, 'KeyZ', 'intro');
  const started = await page.evaluate(() => window.__SCG.mode);
  if (started !== 'play') throw new Error(`expected the desk, got ${started}`);
  for (let week = 0; week < 4; week += 1) await untilChange(page, 'KeyZ', 'week');
  const mid = await page.evaluate(() => ({ ...window.__SCG }));
  if (mid.week !== 5 || mid.mode !== 'play') throw new Error(`expected week 5, got ${JSON.stringify(mid)}`);
  await tap(page, 'KeyS');
  if (shootGameplay) await shot(page, shootGameplay);
  await untilChange(page, 'KeyZ', 'week');
  for (let guard = 0; guard < 30; guard += 1) {
    const mode = await page.evaluate(() => window.__SCG.mode);
    if (mode === 'debrief') break;
    if (mode !== 'play') throw new Error(`stuck in ${mode}`);
    await tap(page, 'KeyS');
    await untilChange(page, 'KeyZ', 'week');
  }
  const end = await page.evaluate(() => ({ ...window.__SCG }));
  if (end.mode !== 'debrief' || end.debriefPage !== 0) throw new Error(`expected the chart, got ${JSON.stringify(end)}`);
  if (shootDebrief) await shot(page, shootDebrief);
}

async function openPage(browser, viewport, dsf = 1) {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(msg.text());
  });
  await page.setViewport({ ...viewport, deviceScaleFactor: dsf });
  await page.goto(`${base}/?fast=1`, { waitUntil: 'networkidle0' });
  await page.waitForFunction(() => window.__SCG && window.__SCG.mode === 'title');
  const scale = await page.evaluate(() => document.documentElement.dataset.scale);
  return { page, errors, scale };
}

let base = '';

const server = await serve();
const port = server.address().port;
base = `http://127.0.0.1:${port}`;
fs.mkdirSync(outDir, { recursive: true });

const browser = await puppeteer.launch({
  executablePath: chrome,
  headless: true,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--hide-scrollbars'],
});

try {
  const desktop = await openPage(browser, { width: 900, height: 1280 });
  console.log('desktop scale', desktop.scale);
  if (Number(desktop.scale) < 2) throw new Error(`desktop scale ${desktop.scale} is below 2`);
  await shot(desktop.page, 'scg-font-title-desktop.png');

  const box = await desktop.page.$('#bottom');
  const rect = await box.boundingBox();
  const itemY = rect.y + ((96 + 20 + 8) / 192) * rect.height;
  await desktop.page.mouse.click(rect.x + rect.width / 2, itemY);
  await desktop.page.waitForFunction(() => window.__SCG.mode === 'select');
  await desktop.page.keyboard.press('Escape');
  await desktop.page.waitForFunction(() => window.__SCG.mode === 'title');

  await playTo(desktop.page, {
    shootGameplay: 'scg-font-gameplay-desktop.png',
    shootDebrief: 'scg-font-debrief-desktop.png',
  });
  if (desktop.errors.length) throw new Error(desktop.errors.join('\n'));
  await desktop.page.close();

  const phone = await openPage(browser, { width: 390, height: 844 }, 2);
  console.log('phone scale', phone.scale);
  if (Number(phone.scale) < 1) throw new Error(`phone scale ${phone.scale}`);
  await shot(phone.page, 'scg-font-title-mobile.png');
  await playTo(phone.page, {
    shootGameplay: 'scg-font-gameplay-mobile.png',
    shootDebrief: 'scg-font-debrief-mobile.png',
  });
  if (phone.errors.length) throw new Error(phone.errors.join('\n'));

  const wide = await openPage(browser, { width: 1440, height: 900 });
  console.log('laptop scale', wide.scale);
  if (Number(wide.scale) < 2) throw new Error(`1440x900 scale ${wide.scale} is below 2`);
  await wide.page.close();
  console.log('browser ok');
} finally {
  await browser.close();
  server.close();
}
