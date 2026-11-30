# Chasing Flow — chasingflow.ch

Production static site for **Chasing Flow**, an independent iOS studio in Switzerland
(HuntMate · Lake Zürich).

The design is called **Laminar**. The page is a
stream that arrives turbulent and goes smooth while you hold still, drawn in paper, ink and
hairlines, with no accent colour other than the apps themselves.

## Stack

Plain HTML + CSS + vanilla JS. No frameworks, no libraries, no build step.

| File | Purpose |
| --- | --- |
| `index.html` | The homepage: hero (Fig. 1), the app index, studio, contact form, footer (Fig. 2) |
| `styles.css` | Everything visual. Design tokens are documented in the header comment; the last section ("LEGAL PAGES + 404") belongs to the pages below |
| `main.js` | The noise variable, the two canvas figures, the live hairlines, reveals, the contact form. Homepage only |
| `impressum.html` / `privacy.html` | The site's own legal pages. HTML + CSS only |
| `huntmate-privacy.html` / `lakezurich-privacy.html` | The apps' privacy policies (DE/IT and DE/EN). These URLs are registered with the App Store; do not rename them or their `#de` / `#it` / `#en` anchors |
| `404.html` | Served by GitHub Pages for any missing path, at any depth, so every URL in it is root-absolute |
| `mark.svg` | The mark: five straight layers and a stone. The source for the icons; no page loads it. In the page headers the mark is its stone alone, a small inline SVG |
| `favicon.svg` / `favicon.ico` / `icon-512.png` / `apple-touch-icon.png` / `og.png` | Icons (cut from the mark) and the share image |
| `assets/hunt/` · `assets/lake/` | App icon and six store screenshots per app (WebP, 369 × 800) |
| `.claude/serve.mjs` | Dependency-free static server for local preview |

## Run locally

```sh
node .claude/serve.mjs 4173
# → http://localhost:4173
```

Pages link home as `/` and load their icons from the root, so use a server rather than opening
files from disk. The local server answers a missing path with plain text; to see the real 404
page open `/404.html`.

## How it works

**The noise.** One number, `T`, runs the homepage. It starts at 1.00, drains to 0.00 while the
visitor holds still, and is stirred back up by movement: a flick of the page (a slow reading
scroll barely registers), dragging the stone, a tap in the stream, or coming back to the tab.
It is printed wherever an element carries `data-noise` (the figure) or `data-state`
(Turbulent / Settling / Laminar): under the hero, in the header once the hero has scrolled
away (from 430px wide; a phone has no room for it), and large in the Studio section.

**The figures.** `canvas[data-stream="hero"]` and `canvas[data-stream="foot"]` are bundles of
hair-thin streamlines, each sized to its `[data-band]`. Three octaves of displacement fade out
as `T` falls, the finest first. The hero has an ink stone the lines part around; it follows the
pointer (or a deliberate sideways drag on touch) and drifts home when released. The footer is
the same stream at rest.

**The rules.** Every hairline is `<span class="rule">`, a CSS border. Add `data-rule` and
`main.js` replaces it with a single live streamline that arrives disturbed, settles onto the
pixel grid and bows away from the pointer (slipping over it when pushed too far);
`data-rule="section"` adds a slow tracer that comes back every few seconds. Put `data-ink` on
the row that owns a rule and the line inks in on hover or focus.

**Performance.** One `requestAnimationFrame` loop: full rate while something is disturbed,
about 30 fps while only the calm stream drifts, stopped when nothing on screen moves or the tab
is hidden. Canvases off screen are skipped, and all of them share one pixel budget. Scrolling
is native throughout.

**Without JavaScript.** An inline script adds `html.js`; reveal-hiding is gated behind that
class and the class is removed again after three seconds if `main.js` never reports `ready`.
Without it nothing is hidden, rules stay CSS borders, the figure bands show a CSS hairline
pattern, the readouts are omitted, and the contact form posts to Web3Forms the ordinary way.

**Reduced motion.** With `prefers-reduced-motion: reduce` there is no loop, no reveal and no
live rule; the two figures are drawn once as a still, laminar plate and the noise readouts are
hidden. On the 404 page the tracers stand still.

**Dark scheme.** `prefers-color-scheme` swaps paper and ink through the custom properties in
`:root`; the canvases read `--ink-rgb`, and the mark is `currentColor`.

**Legal pages and the 404** load no script at all. They share the header, the sheet, the small
print and the footer line with the homepage; each `<section>` in a `.doc-body` becomes a ruled,
numbered row (the numbers are a CSS counter, not text). Their wording is legal text: restyle
through `styles.css`, do not edit sentences in passing.

## Add an app

An app is one `<li class="app">` in the `<ol class="index">` of `index.html`. Copy an existing
one and change:

- the number (`A/03`), icon, name, the blurb and the App Store link;
- the six `<figure class="tile">` screenshots (`--i` is the position, `data-title` the short
  caption under the strip: a pager on phones, shown on hover from 1000px);
- the inline custom properties on the `<li>`: `--shot-ar` and `--shot-pos` crop the store
  frames to the device, `--shot-bg` is the frame's own ground colour.

Then put the images in `assets/<app>/`, add the app's privacy page (copy one of the two
existing ones) and link it from the app's `<li>` and from "OUR APPS" in `privacy.html`, and
update the count in the section lead ("Two so far.") and in the meta descriptions.

## Deployment

Pushed to `main` → deployed to **GitHub Pages** by [`.github/workflows/deploy.yml`](.github/workflows/deploy.yml)
(only the site files are published; repo docs and tooling are excluded from the artifact).
Custom domain: **www.chasingflow.ch** (primary; the apex `chasingflow.ch` redirects to it —
GitHub's recommended setup). DNS at Hostpoint:

| Type | Host | Value |
| --- | --- | --- |
| A | `@` | `185.199.108.153`, `185.199.109.153`, `185.199.110.153`, `185.199.111.153` |
| AAAA | `@` | `2606:50c0:8000::153`, `2606:50c0:8001::153`, `2606:50c0:8002::153`, `2606:50c0:8003::153` |
| CNAME | `www` | `martinotschudi.github.io` |

After DNS propagates, enable **Enforce HTTPS** in the repo's Pages settings
(GitHub provisions the certificate automatically once the domain resolves).

## Open items

1. **Privacy, "LAST UPDATED".** The web-fonts paragraph now names Geist and Geist Mono, but the
   date still reads July 2026.
2. **Contact address.** The legal pages give `marti.tschudi@gmail.com`; swap in a
   chasingflow.ch mailbox if one is created (impressum, privacy, both app policies).
3. **Fonts.** Geist and Geist Mono load from Google Fonts, which the privacy page discloses.
   Self-hosting them would remove that third-party request and the paragraph with it.
4. **Real devices.** Motion and layout were checked in headless Chrome at desktop and iPhone
   sizes, light and dark, not yet on a physical iPhone.
5. **Screenshots at 2x.** The store frames are 369 px wide and look soft on 3x iPhones. Export
   each at 738 × 1600 with the same framing (e.g. `assets/hunt/01-home@2x.webp`) and give the
   twelve tile images `srcset="…01-home.webp 369w, …01-home@2x.webp 738w"` and
   `sizes="(min-width: 700px) 208px, 54vw"`.
6. **HuntMate or Huntmate.** The homepage says HuntMate; the app's store artwork and its
   privacy policy say Huntmate. Settle on the App Store spelling and align the other.
