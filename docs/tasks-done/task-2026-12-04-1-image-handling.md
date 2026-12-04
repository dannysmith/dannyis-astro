# Task: Image handling

Rework how images work on the site: markdown-first authoring with captions, display options and light/dark variants, and a simpler `BasicImage` underneath. Closes [#176](https://github.com/dannysmith/dannyis-astro/issues/176).

The requirements, decisions, findings and remaining questions are in the brief, [`task-2026-12-04-x-images.md`](./task-2026-12-04-x-images.md). It stays as the reference and the place for notes. Record anything decided or learned during this task there, then build from it here.

Each phase should leave the site working and pass `bun run check:all`. For visual changes, check light and dark with `bun run shoot` on the styleguide and a post with images.

## Phase 1: Quick wins

Changes that need no further decisions. They make the starting point smaller and cleaner before the bigger work.

- [x] **Remove `showAlt`, `sourceUrl` and `sourceTitle`** from `BasicImage`. Migrate their uses in `src/content/articles/article-styleguide.mdx` and `src/pages/styleguide/components.astro`. Where an example showed attribution, put it in the caption text.
- [x] **Make `alt` required** (empty string allowed for decorative images).
- [x] **Formats: AVIF → WebP → JPEG `<img>`.** Change `formats` to `['avif', 'webp']` and keep `fallbackFormat="jpg"`, dropping the redundant `image/jpeg` `<source>`. Leave the GIF branch alone until phase 2 settles it.
- [x] **Remote and public images render a plain `<img>`** inside the figure: any `http(s)` URL, and paths into `public/` such as `/uploads/…`. Hotlinked, not optimised, even for hosts in `image.remotePatterns`. `width`/`height` are optional and passed straight through. Remove the made-up 800×400 default.
- [x] **Pass unknown props through to the image**, spread after our defaults so a passed value wins. Merge `class` with ours. Type the props against Astro's `Picture` props, so `astro check` catches typos.
- [x] **Fix `src` typing:** it accepts `ImageMetadata` as well as strings, and the type should say so.
- [x] **Frame and corner radius wrap only the image**, not the caption. Structure only: keep the current look until the frame redesign (phase 5).
- [x] **Bleed captions:** left-aligned for `bleed="left"`, right-aligned for `bleed="right"`, centred for `full`.
- [x] **`Grid` gets `bleed="left" | "right" | "full"`.** Pure layout: the grid breaks out of the article column the same way a bleeding image does, whatever is inside. Add a styleguide example.
- [x] **Lightbox reads `currentSrc`** instead of `src`, so it shows the format and size the browser actually chose rather than the JPEG fallback.

## Phase 2: Experiments

Answer the open technical questions with small tests before building the bigger pieces. Work in `docs/tasks-todo/temporary/` and on a scratchpad page (`src/pages/scratchpad/`), or on a draft note where the markdown pipeline is needed. Record the results in the brief, then delete the scratch files.

- [x] **GIFs.** Run an animated GIF through `Picture` with the phase 1 formats. Does an AVIF source freeze it on the first frame? Does animated WebP work? Decide the GIF special case: the GIF itself, or animated WebP with a GIF fallback.
- [x] **AVIF on screenshots.** Compare AVIF and WebP at default quality on two or three real, text-heavy screenshots: file size and sharpness of small text. Set an AVIF `quality` if needed.
- [x] **Variant lookup.** Test the front-runner from the brief: a Sätteri mdast plugin that writes `import.meta.glob('./photo.{light,dark}.png', { eager: true, import: 'default' })` into the MDX. Check that:
  - it compiles inside MDX ESM;
  - in `bun run dev`, adding a variant shows up on page refresh without a server restart;
  - in an incremental build, adding a variant re-renders that post only.

  If it fails, try the thin wrapper component next (option 3 in the brief).
- [x] **Sätteri details.** Check that alt text containing `|` reaches an mdast plugin untouched, and how a title can be parsed as inline markdown and emitted as JSX children. Find out what currently happens to linked images (`[![alt](img)](url)`) and inline images, and what would render them if the `img` → `BasicImage` remap went away.
- [x] **Decide the approach** for phases 3 and 4 and write it into the brief.

## Phase 3: Light and dark variants in BasicImage

`BasicImage` stays "dumb": it renders what it's given and decides only what shows in which theme.

- [x] Add `darkSrc` and `lightSrc` props. `src` is the image you wrote. `darkSrc` replaces it in dark mode, `lightSrc` in light mode. If both are given, `src` is never shown: warn at build time.
- [x] Render both images, and hide the inactive one with CSS on `:root[data-theme]`. Both lazy-loaded, so the hidden one isn't downloaded. Identical layout, so the swap doesn't shift anything. Alt text and caption shared.
- [x] **Caption as children**, rendered in the `<figcaption>`. Keep the `caption` string prop.
- [x] **GIFs through `Picture`** with `formats={['webp']}` and `fallbackFormat="gif"`, replacing the plain-`<img>` branch.
- [x] **Print** shows `src`.
- [x] **Feeds** (`src/utils/feed-html.ts`) show `src` once and drop the hidden copy.
- [x] **Pagefind, llms.txt** and anything else reading post content ignore the hidden copy.
- [x] Styleguide example with an imported pair.

## Phase 4: Markdown images

The markdown route: what `![alt|options](path "caption")` turns into. See "Approach for phases 3 and 4" in the brief, and start from the prototype in `docs/tasks-todo/temporary/satteri-markdown-images.prototype.mjs`.

- [x] **`satteri-markdown-images.mjs`**: in MDX, a paragraph containing only images becomes one `<BasicImage>` per image. Local paths are imported; remote and `public/` paths pass through as strings. Unit tests.
- [x] **Alt-text options** (M6 in the brief): a plain number for width, `framed`, `fullbleed`, `leftbleed`, `rightbleed`. Take options off the end of the alt while each is recognised (trimmed, case-insensitive), and remove them from the alt text. Unit tests for the parser, including alt text that naturally contains `|`.
- [x] **Captions with inline markdown**: the title parsed with `markdownToMdast` and passed as children. Feeds keep the markdown too.
- [x] **Variant lookup:** exact-path `import.meta.glob` expressions in the attributes for `.light`/`.dark` siblings of the filename written. A written path that's itself a `.light`/`.dark` file gets no lookup. A written path that doesn't exist is an error. Check what happens with glob characters (`[`, `{`, `*`) in a filename. Tests for the rules.
- [x] **Remove the `img` → `BasicImage` mapping** and retire `satteri-image-caption.mjs` and `satteri-unwrap-images.mjs`. `Grid` galleries must still work.
- [x] **Fix `generateSummary()`'s image stripping** so titles containing `)` and linked images don't leak into descriptions.
- [x] **Drop `BasicImage`'s site-wide asset glob** (brief, "Approach" item 6). The plugin rewrites `src="/src/assets/…"` on hand-written `<BasicImage>` into an import, and `.astro` callers import their images.
- [x] Check that inline images, linked images and `Grid` galleries behave as the brief describes (M7, M8), without writing special-case code unless something is actually broken.

## Phase 5: Frame redesign

Design the new frame together: around the image only, different in light and dark mode. Experiment on the styleguide first.

- [x] Frame around the image only: a `--color-border` hairline, a mat of `--color-text` at 6% (light) or 10% (dark) alpha, and a hairline around the image, with concentric corners. Bled edges lose their border and corners. Checked on callouts, secondary, code and accent backgrounds, and in a grid.

## Phase 6: Lightbox

Rebuilding the lightbox is #177. On this branch, only make it show the full-size image again, as it does on `main`.

- [x] Open the largest file in the format the browser chose, rather than the column-sized `currentSrc`.

Updating existing posts to use the new options is #178.

## Phase 7: Review

- [x] Review the whole change for correctness and leftover complexity. Fixed from the review: bleed corners, borders and caption alignment now apply only in the article layout, where bleeds happen; `@assets/…` paths work in markdown images; a `/src/…` string outside MDX throws instead of 404ing in production; simpler variant logic; a duplicated `class` on hotlinked images.
- [x] Update the styleguides (`src/pages/styleguide/`, `src/content/articles/article-styleguide.mdx`) so every option has a working example. Added a `.dark` file found by name (`styleguide-theme.png`), a pinned `.dark` path and a hotlinked `public/` image.
- [x] Update developer docs for accuracy: `docs/developer/content-authoring.md` (images and galleries), `content-system.md` (the Sätteri plugins), `component-patterns.md` (lightbox), `architecture-guide.md` and `accessibility-and-performance.md` (image mentions).
- [x] Move both task docs to `docs/tasks-done/`. #176 closes with the pull request.

Left as they are: hard-break-separated and reference-style images aren't converted; the "both variants" warning repeats once per feed; `|300` images open at 2× in the lightbox, not the original (#177).
