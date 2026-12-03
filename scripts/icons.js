#!/usr/bin/env node
/* Regenerate the raster icons from assets/favicon.svg.
   Usage: node scripts/icons.js
   Writes favicon.ico (16, 32 and 48 px), apple-touch-icon.png (180 px, square,
   no transparency) and assets/icon-192.png / assets/icon-512.png for the
   web manifest. Needs Playwright, the same as scripts/check.js. */

const fs = require('fs');
const path = require('path');

const root = path.dirname(__dirname);
const svg = fs.readFileSync(path.join(root, 'assets', 'favicon.svg'), 'utf8');
const GROUND = '#0f0f0e';

function loadPlaywright() {
  try { return require('playwright'); } catch (e) { /* fall through */ }
  try { return require('/opt/node-tools/node_modules/playwright'); } catch (e) { /* fall through */ }
  console.error('Playwright not found. npm i -D playwright, or run inside a Claude cloud session.');
  process.exit(2);
}

// An .ico file is a small directory followed by the images; PNG payloads are allowed.
function ico(images) {
  const header = Buffer.alloc(6);
  header.writeUInt16LE(0, 0);
  header.writeUInt16LE(1, 2);
  header.writeUInt16LE(images.length, 4);
  const entries = [];
  let offset = 6 + 16 * images.length;
  for (const { size, png } of images) {
    const e = Buffer.alloc(16);
    e.writeUInt8(size >= 256 ? 0 : size, 0);
    e.writeUInt8(size >= 256 ? 0 : size, 1);
    e.writeUInt8(0, 2);
    e.writeUInt8(0, 3);
    e.writeUInt16LE(1, 4);
    e.writeUInt16LE(32, 6);
    e.writeUInt32LE(png.length, 8);
    e.writeUInt32LE(offset, 12);
    entries.push(e);
    offset += png.length;
  }
  return Buffer.concat([header, ...entries, ...images.map((i) => i.png)]);
}

(async () => {
  const { chromium } = loadPlaywright();
  const launch = { args: ['--no-sandbox'] };
  if (fs.existsSync('/opt/pw-browsers/chromium')) launch.executablePath = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(launch);

  async function render(size, solid) {
    const page = await browser.newPage({ viewport: { width: size, height: size }, deviceScaleFactor: 1 });
    const sized = svg.replace('<svg ', `<svg width="${size}" height="${size}" `);
    await page.setContent(`<body style="margin:0;background:${solid ? GROUND : 'transparent'}">${sized}</body>`);
    const png = await page.screenshot({ omitBackground: !solid, clip: { x: 0, y: 0, width: size, height: size } });
    await page.close();
    return png;
  }

  const small = [];
  for (const size of [16, 32, 48]) small.push({ size, png: await render(size, false) });
  fs.writeFileSync(path.join(root, 'favicon.ico'), ico(small));
  fs.writeFileSync(path.join(root, 'apple-touch-icon.png'), await render(180, true));
  fs.writeFileSync(path.join(root, 'assets', 'icon-192.png'), await render(192, true));
  fs.writeFileSync(path.join(root, 'assets', 'icon-512.png'), await render(512, true));
  await browser.close();
  console.log('wrote favicon.ico, apple-touch-icon.png, assets/icon-192.png, assets/icon-512.png');
})();
