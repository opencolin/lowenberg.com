#!/usr/bin/env node
/* Smoke test for lowenberg.com.
   Usage: node scripts/check.js [baseUrl] [outDir]
   Serve the repo first, e.g.  python3 -m http.server 8123 --bind 127.0.0.1
   Renders six viewport/theme combinations, saves screenshots to outDir, and
   reports console errors, failed requests, horizontal overflow, invalid JSON-LD,
   a clipped hero name, a nav bar that wraps or is wider than the screen, any
   wrapped row in the hero "Now" list, an open menu that is taller than the
   screen, and a "Let's connect" block that is missing, short of its six
   links, has slipped down the page, or does not fit in the first screen of a
   phone. Every page is loaded under the
   Content-Security-Policy from vercel.json, so anything the policy would
   block in production shows up here as a console error, and the policy's
   script hashes are compared with the inline scripts in both directions.
   Exits 1 if anything is wrong. */

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const base = process.argv[2] || 'http://127.0.0.1:8123/';
const out = process.argv[3] || 'out';

function loadPlaywright() {
  try { return require('playwright'); } catch (e) { /* fall through */ }
  try { return require('/opt/node-tools/node_modules/playwright'); } catch (e) { /* fall through */ }
  console.error('Playwright not found. npm i -D playwright, or run inside a Claude cloud session.');
  process.exit(2);
}

const repo = path.dirname(__dirname);

// The policy served in production, minus the one directive that cannot work over plain http.
function productionCsp() {
  const config = JSON.parse(fs.readFileSync(path.join(repo, 'vercel.json'), 'utf8'));
  for (const rule of config.headers || []) {
    for (const h of rule.headers || []) {
      if (h.key.toLowerCase() === 'content-security-policy') return h.value;
    }
  }
  return null;
}

// Every inline script needs its sha256 in the policy, or browsers refuse to run it.
// A hash in the policy that matches no script is reported too, so old ones do not pile up.
function missingScriptHashes(csp) {
  const missing = [];
  const seen = new Set();
  for (const file of ['index.html', '404.html']) {
    const html = fs.readFileSync(path.join(repo, file), 'utf8');
    for (const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g)) {
      const hash = "'sha256-" + crypto.createHash('sha256').update(m[1], 'utf8').digest('base64') + "'";
      seen.add(hash);
      if (!csp.includes(hash)) missing.push(`${file}: inline script hash ${hash} is not in vercel.json`);
    }
  }
  for (const h of csp.match(/'sha256-[^']+'/g) || []) {
    if (!seen.has(h)) missing.push(`vercel.json: ${h} matches no inline script`);
  }
  return missing;
}

(async () => {
  const { chromium } = loadPlaywright();
  fs.mkdirSync(out, { recursive: true });
  const launch = { args: ['--no-sandbox'] };
  if (fs.existsSync('/opt/pw-browsers/chromium')) launch.executablePath = '/opt/pw-browsers/chromium';
  const browser = await chromium.launch(launch);
  const issues = [];

  const csp = productionCsp();
  if (!csp) issues.push('vercel.json: no Content-Security-Policy header');
  else issues.push(...missingScriptHashes(csp));
  const localCsp = csp ? csp.replace(/;?\s*upgrade-insecure-requests/, '') : null;

  async function underCsp(ctx) {
    if (!localCsp) return;
    await ctx.route('**/*', async (route) => {
      if (route.request().resourceType() !== 'document') return route.continue();
      const response = await route.fetch();
      await route.fulfill({ response, headers: { ...response.headers(), 'content-security-policy': localCsp } });
    });
  }

  async function run(name, viewport, colorScheme) {
    const ctx = await browser.newContext({ viewport, colorScheme, deviceScaleFactor: 1 });
    await underCsp(ctx);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => issues.push(`${name}: pageerror ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') issues.push(`${name}: console ${m.text()}`); });
    page.on('requestfailed', (r) => issues.push(`${name}: request failed ${r.url()}`));
    await page.goto(base, { waitUntil: 'networkidle' });
    await page.waitForTimeout(1500);
    await page.evaluate(() => document.querySelectorAll('[data-reveal]').forEach((el) => el.classList.add('in')));
    await page.waitForTimeout(800);

    const m = await page.evaluate(() => {
      const d = document.documentElement;
      const rows = Array.from(document.querySelectorAll('.hero__now li'));
      const navInner = document.querySelector('.nav__inner');
      let ld = 'missing';
      const s = document.querySelector('script[type="application/ld+json"]');
      if (s) { try { JSON.parse(s.textContent); ld = 'valid'; } catch (e) { ld = 'INVALID ' + e.message; } }
      const top = (sel) => { const el = document.querySelector(sel); return el ? el.getBoundingClientRect().top + window.scrollY : null; };
      const nameClip = Array.from(document.querySelectorAll('.hero__line')).some((l) => l.firstElementChild && l.firstElementChild.getBoundingClientRect().right > l.getBoundingClientRect().right + 0.5);
      const brand = document.querySelector('.nav__brand');
      return {
        nameClip,
        brandWraps: !!brand && brand.getBoundingClientRect().height > 40,
        // The bar is position: fixed, so its overflow never shows in the page's own scroll width.
        navOverflow: !!navInner && navInner.scrollWidth > navInner.clientWidth,
        connectTop: top('#connect'),
        connectBottom: (() => { const el = document.querySelector('#connect'); return el ? el.getBoundingClientRect().bottom + window.scrollY : null; })(),
        deckTop: top('.hero__deck'),
        connectLinks: document.querySelectorAll('#connect a[href]').length,
        cardTop: top('.hero__card'),
        ledgerTop: top('.ledger'),
        oneColumn: window.matchMedia('(max-width: 960px)').matches,
        overflow: d.scrollWidth > d.clientWidth ? `${d.scrollWidth} > ${d.clientWidth}` : null,
        heroRowWrapped: rows.some((li) => { const s = li.querySelectorAll('span'); return s.length === 2 && s[0].getBoundingClientRect().height > 26; }),
        ld,
        nowWidths: Array.from(document.querySelectorAll('.now > li')).map((el) => Math.round(el.getBoundingClientRect().width)),
      };
    });
    if (m.overflow) issues.push(`${name}: horizontal overflow ${m.overflow}`);
    if (m.heroRowWrapped) issues.push(`${name}: a hero Now row wraps`);
    if (m.nameClip) issues.push(`${name}: hero name is clipped`);
    if (m.brandWraps) issues.push(`${name}: nav brand wraps`);
    if (m.navOverflow) issues.push(`${name}: nav bar is wider than the screen`);
    // "Let's connect" has to stay at the top: people open this page on a phone to connect in person.
    if (m.connectTop === null || m.connectLinks < 6) issues.push(`${name}: connect block missing or short (${m.connectLinks} links)`);
    else {
      if (m.ledgerTop === null) issues.push(`${name}: numbers strip missing`);
      else if (m.connectTop > m.ledgerTop) issues.push(`${name}: connect block is below the numbers strip`);
      if (m.oneColumn && m.connectTop > m.cardTop) issues.push(`${name}: connect block is below the portrait on one column`);
      if (m.oneColumn && m.connectTop > m.deckTop) issues.push(`${name}: connect block is below the introduction on one column`);
      if (m.oneColumn && m.connectBottom > viewport.height) issues.push(`${name}: connect block does not fit in the first screen (ends at ${Math.round(m.connectBottom)}px of ${viewport.height})`);
    }
    if (m.ld !== 'valid') issues.push(`${name}: JSON-LD ${m.ld}`);
    console.log(`${name}: now card widths ${m.nowWidths.join(',')}`);

    await page.screenshot({ path: path.join(out, `${name}.png`), fullPage: true });

    // A menu that scrolls hides its last lines, so it has to fit the screen.
    if (m.oneColumn) {
      const button = page.locator('#menu-toggle');
      // The button is hidden when the inline script did not run, for instance under a stale hash.
      if (await button.isVisible()) {
        await button.click();
        const menu = await page.evaluate(() => { const el = document.querySelector('#mobile-nav'); return { need: el.scrollHeight, have: el.clientHeight }; });
        if (menu.need > menu.have) issues.push(`${name}: the open menu is taller than the screen (${menu.need}px of ${menu.have})`);
        await page.keyboard.press('Escape');
      } else issues.push(`${name}: the menu button is not visible`);
    }
    await ctx.close();
  }

  await run('desktop-dark', { width: 1440, height: 900 }, 'dark');
  await run('desktop-light', { width: 1440, height: 900 }, 'light');
  await run('laptop-light', { width: 1024, height: 768 }, 'light');
  await run('tablet-dark', { width: 820, height: 1180 }, 'dark');
  // Phone heights are what the browser shows with its toolbars up, not the screen size.
  await run('phone-light', { width: 390, height: 664 }, 'light');
  await run('small-phone-dark', { width: 375, height: 548 }, 'dark');

  // The 404 page shares the stylesheet and the policy.
  {
    const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
    await underCsp(ctx);
    const page = await ctx.newPage();
    page.on('pageerror', (e) => issues.push(`404: pageerror ${e.message}`));
    page.on('console', (m) => { if (m.type() === 'error') issues.push(`404: console ${m.text()}`); });
    page.on('requestfailed', (r) => issues.push(`404: request failed ${r.url()}`));
    await page.goto(new URL('404.html', base).href, { waitUntil: 'networkidle' });
    await page.screenshot({ path: path.join(out, '404.png') });
    await ctx.close();
  }
  await browser.close();

  if (issues.length) {
    console.error('ISSUES:\n' + issues.join('\n'));
    process.exit(1);
  }
  console.log('no issues; screenshots in', out);
})();
