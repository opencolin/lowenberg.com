# lowenberg.com

Personal site for Colin Lowenberg. A single static page: no build step, no framework, no analytics.

## Structure

```
index.html        page content and metadata
404.html          not-found page
css/styles.css    design tokens (dark-first, light counterpart) and layout
js/main.js        theme toggle, SF clock, reveal, count-up, filters, hero canvas
assets/           portrait, favicon, Open Graph image, company logos, talk posters
vercel.json       headers, caching and clean URLs for Vercel
scripts/check.js  Playwright smoke test (screenshots, overflow, console, JSON-LD)
scripts/og.py     regenerates assets/og.png
scripts/logo.py   makes a marquee logo from a transparent PNG
HANDOFF.md        state of the project, conventions, and open items
```

## Run locally

Any static server works:

```
python3 -m http.server 8000
```

Then open http://localhost:8000.

## Deploy

The repository is linked to a Vercel project. Pushing to `main` deploys to production; every other branch gets a preview URL. There is nothing to build, so any other static host works too.

## Editing content

- **Roles, numbers, timeline, projects, talks, events** live directly in `index.html`, each in a clearly labeled section.
- **Project filters** use the `data-tags` attribute on each `.project` item; the chips in `.filters` match on those tags. Keep the card count a multiple of 6.
- **Ledger numbers** animate from `data-count` and `data-suffix`; the text inside is the resting value shown before JavaScript runs.
- **Company logos** are in the marquee twice (the loop needs two identical lists). Add one with `python3 scripts/logo.py <transparent.png> <name>`, then add the `<img>` to both lists.
- **Colors and type** are tokens at the top of `css/styles.css`. Light theme values sit in the `prefers-color-scheme: light` block and the `[data-theme="light"]` block; keep them identical.

Fonts load from Google Fonts (Newsreader, Geist, Geist Mono) with system fallbacks.

`HANDOFF.md` has the conventions worth knowing before changing layout or CSS.
