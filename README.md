# ProtScribe-bio.github.io

Source of **<https://protscribe-bio.github.io/>** — the group site and the ProtScribe
technical-report page. Static HTML, CSS and JavaScript. No build step, no external requests.

Deployed from `main` (repository root) via GitHub Pages; every push republishes the site in about
30 seconds.

```
.
├── index.html                 # home: hero (vision + team), works grid, about, timeline
├── assets/js/protein-scene.js # WebGL stage (three.js + custom GLSL)
├── assets/js/home2.js         # scroll orchestration for the stage
├── assets/js/three.module.js  # three.js r169, vendored
├── assets/data/protein.json   # Cα trace + map layout
├── ProtScribe/
│   ├── index.html             # report page
│   ├── paper.pdf              # the report itself (7.8 MB)
│   ├── assets/detail.css      # report-only styles
│   ├── assets/detail.js       # reading progress, section nav, citation copy
│   ├── figures/*.webp         # paper figures, web-sized (10 files, ~570 KB total)
│   └── video/
│       ├── film-trailer.mp4            # 74 s 3D trailer (1280×720, ~14 MB)
│       ├── protscribe-short.mp4        # 95 s film   (1280×720, ~3.6 MB)
│       ├── protscribe.mp4              # full brief  (4:45,  1280×720, ~11 MB)
│       ├── protscribe-short-poster.jpg
│       └── protscribe-poster.jpg
├── figures/protscribe_fig2.{webp,jpg}  # works-card art (paper Fig. 2) + og:image
├── assets/
│   ├── css/site.css
│   ├── js/site.js             # header state, mobile nav, reveals, filters
│   ├── fonts/                 # self-hosted Inter + JetBrains Mono
│   └── img/                   # SAIL lockup (CN + EN), emblem, favicon
├── 404.html, robots.txt, sitemap.xml, .nojekyll
```

## Look

Two registers, one system. The **home stage** is a dark, cinematic WebGL scene; everything below it —
and the report page — is an editorial paper theme.

### The stage (home)

The film is rendered from the same geometry with **Remotion + @remotion/three**. Two rendering
constraints are load-bearing and documented here because both show up as flicker:

- **Deterministic attributes.** No `Math.random()` in geometry: every frame must be reproducible
  across pages, otherwise the point twinkle re-rolls per rendered frame.
- **`--concurrency=1`.** Headless Chrome renders WebGL across two tabs at once; the tabs do not
  agree on the canvas state, which shows up as alternate frames bright/dark. One tab, no flicker.


- **Real geometry.** `assets/data/protein.json` holds a Cα trace (256 residues, radius of gyration
  normalised to 1) exported from a mmCIF structure, plus a Fibonacci-sphere layout and 2-NN edges
  for the map state.
- **Renderer.** three.js r169 (vendored, 1.2 MB raw) with hand-written GLSL: a tube with a fresnel
  rim, an additive halo pass, twinkling point markers, a line layer and drifting dust. One scroll
  progress value drives the camera orbit, the dolly, the morph and a red "failure patch" mask.
- **Three acts**, 340vh of scroll: *the model* → *diagnose* → *rebuild the curriculum*; the copy for
  each act fades in and out from the same progress value.
- **Fallback.** Without WebGL (or with `prefers-reduced-motion`) the canvas is skipped and a static
  gradient stands in; the copy is still readable.
- **Cost.** ~1.2 MB of JS, one 14 KB data file, no external requests.

### The paper pages

Warm off-white stock, deep teal accent, near-black ink.

- **Base**: `--paper #fbfaf7`, cards on pure white, footer on `#f5f3ee`. One accent — deep teal
  `#0b6572`, not the cobalt blue of the reference sites; a faint violet appears only in the hero
  glow and the grid hairline.
- **Type**: Inter throughout — headlines at 600–650 with −0.03em tracking, body at 400; JetBrains
  Mono for eyebrows, act labels, numbers and code.
- **Contrast** (WCAG): ink 18.1:1, secondary 12.7:1, body 6.0:1, small print 4.9:1, accent links
  6.5:1, white on teal 6.7:1. All at or above AA.
- **Figures**: the paper's own images sit on white cards with a hairline and a soft shadow. Every
  figure, the results table and the figure index share **one measure** (880 px, breaking out 80 px
  each side of the 720 px text column) — one width for evidence, one for prose; heights follow each
  figure's own aspect ratio.
- **Header**: the complete SAIL lockup — emblem plus 上海人工智能实验室 and the English name — sits
  directly on the paper ground in its own colours, followed by `ProtScribe`. Below 1040 px the
  lockup shrinks, below 820 px it becomes the emblem and the full lockup moves into the menu.
- **Works card**: the paper's **Figure 2** on its own paper colour at 16:9, so it fills the card
  media edge to edge. The `Technical report` tag is a link to the bioRxiv preprint
  (<https://www.biorxiv.org/content/10.64898/2026.12.01.770703>); the rest of the card opens the
  report page, using a stretched link so the two targets never nest.
- **Preprint links are deliberately versionless.** `…/770703` and `…/770703.full.pdf` redirect to
  whatever version is current on bioRxiv, so a new revision does not require another site update.
  Do not add `v1`/`v7` suffixes back.
- **Home narrative**: the hero states the research thesis (design from failure), names the group and
  its collaborators, and closes on one line — *“Failure, once it can be named, becomes curriculum.”*
  An **About** section follows Works with three commitments (supervision as the bottleneck; a failure
  map instead of a score; bounded self-improvement) and a short group paragraph.
- **Motion**: 16 px rise-in reveals on scroll, sticky reading progress on the report page, and
  anchor scrolling that accounts for the two sticky bars. Everything respects
  `prefers-reduced-motion`.

## Editing

- **Add a work**: copy a `<a class="work-card">` block in `index.html`, set `data-year` /
  `data-category`, add the matching chip in the aside, and add a `<li>` to the release timeline. The
  filters pick it up automatically.
- **Swap the film**: replace the files in `ProtScribe/video/` and their posters; keep the filenames
  or update both `<source>` tags and `poster` attributes.
- **Rewrite a section**: sections are `<section class="section" id="…">` blocks in
  `ProtScribe/index.html`; the sticky article nav, the URL hashes and the reading progress all
  follow those ids.
- **Colours and type**: `assets/css/site.css` `:root` — `--paper`, `--accent`, `--ink`, plus the
  type scale. `.figure` in `ProtScribe/assets/detail.css` sets the single figure measure.

## Deploy

Live: <https://protscribe-bio.github.io/> — organisation `Protscribe-bio`, public repository
`Protscribe-bio.github.io`, Pages source *Deploy from a branch → `main` → `/ (root)`*.

**Updating the site** — edit locally, then:

```bash
git add -A
git commit -m "what changed"
git push
```

Pages rebuilds automatically; nothing else to configure.

Local preview:

```bash
python3 -m http.server 8123
open http://127.0.0.1:8123/
```

Videos and fonts are served from the same origin, so the only outbound links are the optional ones
to bioRxiv and shlab.org.cn.

## Content provenance

Every number on the report page comes from the paper (`paper.pdf`):

- 149M TrEMBL sequences → 141M after QC → 92.71M representatives → ~60B tokens.
- 1,078,423 PDB-chain cards; 870 ProteinArena design prompts.
- ProTrek validation 14.92 → 23.74 → 29.18 (+8.82, +5.44); references 28.44 and 25.24.
- Hard-prompt group mean 18.0 → 22.8.
- ProteinArena design table: SR, pLDDT, InterPro recovery, Novelty-Hard (0–100 scale).

Figures are the paper's own, exported at web resolution from the LaTeX sources. The films are
generated with Remotion from the same figures and script; schematic panels inside the films are
labelled as such on screen.
