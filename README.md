# lowenberg.com

Personal site for Colin Lowenberg. A single static page: no build step, no framework, no analytics, and no third-party requests.

## Structure

```
index.html        page content and metadata
404.html          not-found page
css/styles.css    fonts, design tokens (dark-first, light counterpart) and layout
js/main.js        theme toggle, motion switch, SF clock, menu, reveal, count-up,
                  filters, hero canvas
assets/           portrait, fonts, icons, Open Graph image, company logos, talk posters
site.webmanifest  name, colours and icons for "add to home screen"
vercel.json       Content-Security-Policy and other headers, caching, clean URLs
scripts/check.js  Playwright smoke test (screenshots, layout, console, JSON-LD,
                  Content-Security-Policy)
scripts/icons.js  regenerates favicon.ico and the PNG icons from assets/favicon.svg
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

To check a change, run the smoke test against the local server:

```
node scripts/check.js http://localhost:8000/ /tmp/shots
```

## Deploy

The repository is linked to a Vercel project. Pushing to `main` deploys to production; every other branch gets a preview URL. There is nothing to build, so any other static host works too.

## Editing content

- **Roles, numbers, timeline, projects, talks, events** live directly in `index.html`, each in a clearly labeled section.
- **A one-word project name** of about 12 letters or more needs a `<wbr>` where it may break (`Sandbox<wbr>Everything`), or it breaks mid-syllable in the narrow three-column cards.
- **Contact links** appear twice: in "Let's connect" in the hero (`#connect`), which sits directly under the name on a phone so all six links are on the first screen, and in the closing section. Change both together.
- **The booking link** appears four times (nav, mobile menu, hero, closing section).
- **Project filters** use the `data-tags` attribute on each `.project` item; the chips in `.filters` match on those tags. Keep the card count a multiple of 6.
- **Ledger numbers** animate from `data-count` and `data-suffix`; the text inside is the resting value shown before JavaScript runs, and the `.sr-only` copy beside it is what screen readers hear. Change all of them together.
- **Company logos** are in the marquee twice (the loop needs two identical lists). Add one with `python3 scripts/logo.py <transparent.png> <name>`, then add the `<img>` to both lists.
- **Colors and type** are tokens at the top of `css/styles.css`. Light theme values sit in the `prefers-color-scheme: light` block and the `[data-theme="light"]` block; keep them identical.

- **Styles and scripts** must live in the files. `vercel.json` sends a Content-Security-Policy that ignores `style="..."` attributes and blocks inline scripts other than the two snippets in the head of `index.html` (stored theme and motion pause) and `404.html` (stored theme), which it allows by hash. If you edit either snippet, the smoke test prints the hash to put in `vercel.json`.

Fonts (Newsreader, Geist, Geist Mono) are served from `assets/fonts/` with system fallbacks.

`HANDOFF.md` has the conventions worth knowing before changing layout or CSS.
