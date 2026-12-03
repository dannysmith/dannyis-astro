# Images: how they should work

Not a task yet. This is the brief for agreeing how images work from the outside: what I type in `.mdx` and `.astro` files, and what each thing produces. Once the [proposed usage](#proposed-usage) below is agreed, we'll work out the implementation and turn this into a proper task.

Starting point: [#176 Let BasicImage take a dark version of an image](https://github.com/dannysmith/dannyis-astro/issues/176). Rather than bolt dark variants onto `BasicImage` as it stands, we're using it as the moment to rethink how images work on the site as a whole.

## What I want

- **Inserting an image should be easy and mostly markdown.** Nearly all my images go in with standard markdown image syntax, sometimes with a caption, much as I do in the Astro Editor docs. That should produce `BasicImage` (which uses Astro's image pipeline underneath).
- **Most images are screenshots**, occasionally other images, used in articles and notes. They're usually larger in actual size than the column they sit in. Clicking one opens the big version in the lightbox.
- **Light and dark variants** of an image should swap with the theme, with no change to the markdown.
- **As uncomplicated as possible.** This isn't a complex problem and `BasicImage` shouldn't get much more complex. Ideally it gets simpler. It's a fundamental part of my personal site, so the solution should be elegant and do exactly what I want, no more.
- **Modernise where it helps.** If newer browser features, modern CSS or newer Astro features let us delete code or do this better, use them.
- **Leave as much as possible to Astro.** No home-grown resizing logic etc unless it's strictly nececarry.
- `BasicImage` must work in `.astro` files as well as MDX files.

## Decisions so far

- **MDX only.** All of this applies to `.mdx` files (and `BasicImage` in `.astro` files). Plain `.md` files keep Astro's standard markdown images: no figure, no caption, no variants. If there turns out to be a trivial way to make `.md` behave the same, great, but I don't expect one. Later, old `.md` posts can be converted to `.mdx`, and that's also the moment to move the legacy `public/uploads/` images into `src/assets/`.
- **Don't resize images.** If I put a massive image in, I want a massive image available: for wide screens, for the lightbox, and for anyone who right-clicks to save it. Astro already never upscales (since v6), and its `constrained` layout already never shows an image wider than its own pixel width.
- **Small images need a way to stay small.** This is the one sizing problem to solve. Phone screenshots, small tool/cropped screenshots shouldn't fill the column or it looks weird (eg a screenshot from an Apple watch). Do it with a prop (or CSS that's easy to apply), not our own resizing code. The phone screenshots are the only reason I've used `<BasicImage>` directly in MDX so far (so I can set `width={300}`). With a better way to do this in markdown, I wouldn't have needed it.
- **Keep every form of `src` working**, including the ones not used right now: relative paths, `/src/assets/…`, `/assets/…`, `@assets/…` imports, remote URLs and public paths (`/uploads/…`). It Provides the highest chance of "Just Works" regardless of how provide paths to images while writing content in my MDX.
- **Keep `bleed`.** Unused at the moment (except the articule styleguide), but I'll use it for editorial images as I write longer articles.
- **Keep `framed`, redesigned.** I expect to use it more. I think I removed it from some older screenshots because I didn't like how the frame looked.
- **Remove `showAlt`, `sourceUrl` and `sourceTitle`.** Alt text is only ever alt text and is never displayed. Attribution goes in the caption as markdown.
- **Feeds and print show the file I wrote**, not a themed alternate variant of it.
- **Lightbox:** undecided between keeping the current script and a no-JavaScript `<dialog>` version, but it gets its own phase in the task.
- **Writing a `.light` or `.dark` file pins it.** If the path in the markdown ends in `.light.{ext}` or `.dark.{ext}`, that file is shown in both themes. For side-by-side comparisons I may only ever have the two variants, with no base file (M5).
- **Display options go in the alt text, Obsidian-style** (`![alt|300|framed](…)`), covering width, frame and bleed (M6). Not in the URL: a fragment or query string could clash with remote images that need one, and appending `|fullbleed` to the alt text is easiest to remember while writing.
- **`Grid` gets `bleed` with all three values**, the same as `BasicImage`, for a simpler mental model. It's pure layout on the grid, regardless of what's inside (M7).
- **No special code for inline or linked images.** Inline images get no figure. Whether they swap theme is whatever falls out of the implementation. Linked images keep their link and don't open the lightbox; check that once it's built before writing anything for it (M8).
- **Caption via `caption` prop or children: whichever suits the implementation**, ideally both (C3).
- **`height` stays and is passed through**, and `BasicImage` passes any props it doesn't handle itself through to what it renders (C4). Exactly how needs discussing.
- **The frame and border radius will wrap only the image**, not the caption.

## Proposed usage

Written as if it were the docs. Each example has an ID (**M1**, **C1**…) so we can go through them one by one. Things still to decide are marked **Decide:**.

### Markdown images (in `.mdx`)

**M1. A plain image.** A markdown image on its own line becomes a figure.

```md
![The Astro Editor sidebar listing three collections](../../assets/articles/ae-sidebar.png)
```

- It's optimised by Astro (AVIF/WebP with a fallback) and lazy-loaded.
- It's shown at its own pixel width, shrunk to fit the column. A 2400px screenshot fills the column; a 500px image is shown at 500px, centred. Nothing is ever scaled up.
- The browser downloads a size suited to the screen. Clicking it opens the lightbox at full size.

**M2. With a caption.** The markdown title becomes the caption. Either quote style works; use the other one inside it.

```md
![The Astro Editor sidebar](../../assets/articles/ae-sidebar.png "The sidebar in Astro Editor 1.2")
![The Astro Editor sidebar](../../assets/articles/ae-sidebar.png 'The "Collections" sidebar')
```

**M3. Markdown inside a caption.** Links, bold, italic and inline code work. This replaces `sourceUrl`/`sourceTitle` with me manually adding them where needed.

```md
![A green cat sitting on a fence](../../assets/notes/cat.png "The green cat I was talking about (source: [MrCatArtist](http://catman.com/art)).")
```

```html
<figcaption>The green cat I was talking about (source: <a href="http://catman.com/art">MrCatArtist</a>).</figcaption>
```

**M4. Light and dark versions.** Put the counterpart next to the file with `.dark` or `.light` before the extension. The markdown doesn't change.

```
assets/articles/
  ae-sidebar.png        ← written in the markdown, a light screenshot
  ae-sidebar.dark.png   ← shown instead in dark mode
```

```md
![The Astro Editor sidebar](../../assets/articles/ae-sidebar.png)
```

If the original is the dark one, add a `.light` version instead:

```
  terminal.png          ← a dark screenshot: shown in dark mode
  terminal.light.png    ← shown instead in light mode
```

The rule is a single one: **a `.light` or `.dark` file beside the one you wrote replaces it in that theme.** It swaps instantly when the theme changes, the hidden version isn't downloaded until it's needed, and alt text and caption are shared.

**M5. Showing one specific version.** If the path you write ends in `.light.{ext}` or `.dark.{ext}`, that exact file is shown in both themes. Nothing swaps.

```
assets/articles/
  ae-sidebar.light.png
  ae-sidebar.dark.png
```

```md
<Grid>
![The sidebar in light mode](../../assets/articles/ae-sidebar.light.png "Light")
![The sidebar in dark mode](../../assets/articles/ae-sidebar.dark.png "Dark")
</Grid>
```

No base file is needed for this. It isn't a special case: the lookup for `ae-sidebar.dark.png` is for `ae-sidebar.dark.dark.png`, which never exists.

**Decide:** with only those two files, should `![…](../../assets/articles/ae-sidebar.png)` (a file that doesn't exist) give the swapping image? That would mean a pair never needs a third file, whether it's pinned in one place, swapping in another, or both. Without it, swapping needs a real base file.

**M6. Display options in markdown.** Add them to the end of the alt text after `|`, as Obsidian does for width. They can come in any order.

```md
![The Voicepad iPhone app|300](../../assets/articles/voicepad-ios.png "The iPhone app, which I rarely open")
![This site's homepage|framed](../../assets/articles/homepage.png)
![This site's homepage|framed|500](../../assets/articles/homepage.png)
![Brighton seafront at dusk|fullbleed](../../assets/articles/brighton.jpg "Brighton at dusk")
```

- **A plain number** is the maximum display width in CSS pixels, as in Obsidian, so Obsidian shows it at that width too. Astro still generates versions up to 2× that width for retina screens. This replaces writing `<BasicImage width={300}>` for phone screenshots.
- **`framed`** draws the frame round the image.
- **`fullbleed`, `leftbleed`, `rightbleed`** are the same as `bleed="full"`, `"left"` and `"right"`.
- **Parsing:** split the alt on `|`, then take options off the end while each one is recognised (trimmed and case-insensitive). The first unrecognised segment stops it, and everything before it stays as alt text. So `![Before | after comparison](…)` is untouched, because ` after comparison` isn't an option. Only the end of the alt is checked, and the options are removed from the alt text on this site.
- In other renderers (GitHub, editors) the options show as part of the alt text. That's acceptable: `framed` or `fullbleed` even says something about the image. Only the bare number reads oddly.
- **Decide:**
  - Spellings. `fullbleed` is what I naturally type. Accept hyphenated forms (`full-bleed`, `bleed-full`) as well, or keep one spelling per option?
  - Height. Obsidian also accepts `|300x200`. Leave height to the component, where it's rare anyway?

**M7. Several images side by side.**

```md
<Grid>
![Before](../../assets/articles/before.png "Before")
![After](../../assets/articles/after.png "After")
</Grid>

<Grid bleed="full">
![The old settings window](../../assets/articles/settings-old.png)
![The new settings window](../../assets/articles/settings-new.png)
</Grid>
```

`bleed` on `Grid` takes the same values as on `BasicImage` (`left`, `right`, `full`) and, like it, only has an effect in articles. It's pure layout: the grid breaks out of the column the same way a bleeding image does, whatever is inside it.

**M8. Inline and linked images.**

```md
Some text with an inline ![icon](../../assets/notes/icon.png) image.

[![A screenshot of the tool](../../assets/notes/tool.png)](https://example.com)
```

An image inside a run of text stays an ordinary inline `<img>`: no figure, no caption. Whether it swaps with the theme is whatever the implementation does by default, with no code written either way. A linked image becomes a figure, keeps its link and doesn't open the lightbox: following the link always wins. It probably already works that way. Check once it's built, before writing code for it.

### BasicImage component (in `.mdx` and `.astro`)

For things markdown doesn't cover, chiefly `bleed`, and in `.astro` files. In MDX, `BasicImage` is auto-imported. Images still need importing unless you use a path string.

**C1. Path strings and imports.**

```mdx
<BasicImage src="/src/assets/articles/ae-sidebar.png" alt="The Astro Editor sidebar" />
<BasicImage src="/assets/articles/ae-sidebar.png" alt="The Astro Editor sidebar" />

import sidebar from '@assets/articles/ae-sidebar.png'
<BasicImage src={sidebar} alt="The Astro Editor sidebar" />
```

All three render the same as **M1**. Theme variants (M4) are found automatically for path strings. **Decide:** also allow relative paths in MDX (`src="../../assets/…"`), so markdown and component use the same paths? Possible if a build plugin rewrites them, as it would for markdown images.

**C2. Variants with imports.** An imported image has no filename the component can check, so give the variant explicitly:

```mdx
import cal from '@assets/notes/calendar.png'
import calDark from '@assets/notes/calendar.dark.png'

<BasicImage src={cal} darkSrc={calDark} alt="The writing calendar" />
```

`lightSrc` works the same way for a dark original. Path strings (C1) don't need either.

**C3. Caption.**

```mdx
<BasicImage src="/src/assets/notes/cat.png" alt="A green cat" caption="The green cat (source: [MrCatArtist](http://catman.com/art))" />

<BasicImage src="/src/assets/notes/cat.png" alt="A green cat">
  The green cat (source: [MrCatArtist](http://catman.com/art))
</BasicImage>
```

Either a `caption` markdown string (same as the markdown title) or the component's children (MDX already parses them as markdown, and in `.astro` they'd be real HTML). Ideally both; the implementation decides.

**C4. Width, height and everything else.**

```mdx
<BasicImage src="/src/assets/articles/ios-sharesheet.png" alt="The share sheet" width={300} />
<BasicImage src="/src/assets/articles/banner.jpg" alt="…" width={800} height={300} />
<BasicImage src="/src/assets/articles/hero.jpg" alt="…" priority quality={90} />
<BasicImage src="/src/assets/articles/diagram.png" alt="…" data-no-lightbox />
```

- `width` is the same as `|300` in markdown.
- `height` is passed through. With Astro's `constrained` layout, giving both `width` and `height` crops the image to that shape (`object-fit: cover`, adjustable with Astro's `fit`/`position`). Rare, but it's what Astro does, so `BasicImage` doesn't fight it.
- **Any prop `BasicImage` doesn't use itself is passed through** to the underlying Astro component: Astro's own props (`priority`, `quality`, `fit`, `position`, `layout`…) and plain HTML attributes (`data-*`, `loading`, `class`…), which Astro puts on the `<img>`.
- **Decide** (see open questions): which of our defaults a passed prop overrides, what happens to `class`, and whether anything can target the `<figure>`.

**C5. Bleed and frame.**

```mdx
<BasicImage src="/src/assets/articles/harbour.jpg" alt="…" bleed="full" caption="Brighton at dusk" />
<BasicImage src="/src/assets/articles/harbour.jpg" alt="…" bleed="left" caption="Left-aligned under the image" />
<BasicImage src="/src/assets/articles/harbour.jpg" alt="…" bleed="right" caption="Right-aligned under the image" />
<BasicImage src="/src/assets/articles/homepage.png" alt="…" framed />
```

- Bleed only has an effect in articles. The caption follows the bleed: left-aligned for `left`, right-aligned for `right`, centred for `full`.
- The frame goes round the image only, not the caption, and looks different in light and dark mode. We'll design that together later.

**C6. Remote and public images.**

```mdx
<BasicImage src="https://example.com/photo.jpg" alt="…" />
<BasicImage src="/uploads/2020-07-02-hot-air-baloon.jpg" alt="…" width={1200} height={800} />
```

- Anything in `public/` can't be measured or optimised by Astro, so it needs `width` and `height` (today there's a made-up 800×400 default, added in a 2025 CSS refactor to stop build errors, not for any deeper reason).
- No theme variants for either.
- **Decide:** how remote images are handled. Three options, set out under [Remote images](#remote-images) in the findings. Recommendation: download them at build time with the site's existing `mirrorImage`, the same as link previews and book covers.

**C7. Final props.**

| Prop | Notes |
| --- | --- |
| `src` | Required. Any form in C1/C6. |
| `alt` | Required. `""` for a decorative image. |
| `caption` | Markdown allowed (or children, see C3). |
| `width` | Maximum display width in CSS pixels. |
| `height` | Passed through. Needed for public images; crops local ones (C4). |
| `darkSrc`, `lightSrc` | Explicit variants for imported images. |
| `bleed` | `left`, `right` or `full`. Articles only. |
| `framed` | Frame round the image. |
| …anything else | Passed through to the underlying Astro component (C4). |

Removed: `showAlt`, `sourceUrl`, `sourceTitle`.

### Everywhere else

- **Feeds** get the file you wrote, once, with its caption as a `<figcaption>` (markdown included).
- **Print** gets the file you wrote.
- **Pagefind, llms.txt** and anything else reading post content ignore the hidden variant.
- **GIFs** work like any other image: animation kept, never scaled up (to confirm with a real GIF).
- **Lightbox:** clicking a figure's image opens the version for the current theme at full size. How it's built is its own phase (see open questions).

## Light and dark variants: details

Business logic, per image:

1. Only `my-image.png`: show it in both themes.
2. `my-image.png` and `my-image.dark.png`: the first in light mode, the second in dark mode.
3. `my-image.png` and `my-image.light.png`: the first in dark mode, the second in light mode.

The reason for 3: I often pull in the original image first, which may be light or dark, and only later (or never) create its counterpart. Whichever came first has to keep working.

All three existing at once should never happen for an image that's meant to swap, because the original is always either light or dark. If it does, use the `.light` and `.dark` files, and print a build warning that the base file isn't shown there.

Writing `.light.{ext}` or `.dark.{ext}` in the path always shows exactly that file, whatever the theme (M5). For side-by-side comparisons there may be only the two variants and no base file.

These rules all come from "look for `.light` and `.dark` siblings of exactly the filename written, and let each replace that file in its theme". Writing `my-image.dark.png` looks for `my-image.dark.dark.png`, which doesn't exist, so pinning needs no special case. The open question in M5 is whether a written base file that doesn't exist, but has both siblings, should count.

## Findings

### How images get rendered today

There are three routes:

1. **Markdown image in `.mdx`.** `@astrojs/mdx` remaps `img` to `BasicImage` (`src/config/mdx-components.ts`). Before that, two Sätteri HAST plugins run: `satteri-unwrap-images.mjs` lifts lone images out of their `<p>` so `Grid` gets clean children, and `satteri-image-caption.mjs` moves the markdown title into a `caption` prop. Relative paths become imports, so `BasicImage` receives `ImageMetadata`, even though `src` is typed `string`.
2. **`<BasicImage>` written directly** in `.mdx` or `.astro`.
3. **Markdown image in `.md`.** No remapping: Astro's own markdown image handling applies. No figure, and the title stays an HTML `title` attribute.

Usage in content right now:

- **`.mdx`:** 33 files with images, about 110 markdown images, nearly all `../../assets/(articles|notes)/…`. Around 20 have captions, a mix of `"…"` and `'…'` quoting.
- **`.md`:** 13 files with images, about 60 of them, almost all `/uploads/…` (62 files in `public/uploads/`, from 2020-era posts).
- **Direct `<BasicImage>`:** 6 posts. `width={300}` for phone screenshots (5 uses across two posts), a light/dark calendar pair with `caption` and `framed`, the `shoot` screenshot with `framed`, Voicepad's `width` + `caption`. Paths are `/src/assets/…` strings (9) or `@assets/…` imports (7 files).
- **No current uses** of `bleed`, `showAlt`, `sourceUrl`, `sourceTitle`, `/assets/…` paths or remote images in content.
- **Existing light/dark pairs** use hyphens (`2026-07-24-new-homepage-light.png`/`-dark.png`, the mermaid and calendar pairs) and are shown side by side on purpose. A `.dark.png` convention doesn't touch them.

### BasicImage internals, and why they're there

From the git history and `docs/tasks-done/task-2026-05-28-1-static-output-delivery-seo-hardening.md`:

- **`fallbackFormat="jpg"`** was added in May 2026 for build size and speed. `formats` only controls the `<source>` elements. The fallback `<img>` defaults to the source's format, and with `constrained` it gets its own full `srcset` ladder. PNG screenshots were producing a PNG ladder up to 3840px (some 4–5MB each): `dist/_astro` went from 112MB to 38MB once it was JPEG, and image generation dominated the build. The cost: it breaks GIFs (hence the separate GIF `<img>` branch), and the fallback loses PNG transparency. Feeds use that fallback, so a screenshot with a transparent window shadow gets a solid background in feed readers.
- **`formats={['avif','webp','jpg']}`** dates from the first version (August 2025). Each format is a full ladder, so every image is encoded at every width three times (AVIF being the slowest to encode). The `jpg` entry in `formats` duplicates the fallback.
- **`sizes` per bleed** was added at the same time as the fallback change, because browsers were fetching the 2155w version for a 700px slot. Still needed (see Astro findings).
- **The 800×400 default** for remote/public images came in with a CSS refactor (August 2025), apparently to stop build errors.
- **String paths** resolve through `import.meta.glob('/src/assets/**/*')`. `/src/assets/…` was added in October 2025 because that's the form content editors write.
- **The frame and border radius** wrap the whole figure, caption included. This changes with the frame redesign.

Everything except `sizes` looks like a workaround for something Astro now does itself, or for a choice we could revisit (see open questions on formats).

### Astro's image docs and source (7.4.12)

Checked against [the images guide](https://docs.astro.build/en/guides/images/), [the `astro:assets` reference](https://docs.astro.build/en/reference/modules/astro-assets/) and the installed source.

- **Wrapping `Image`/`Picture` in your own component is the documented pattern** for consistent defaults and styles. That's what `BasicImage` is.
- **`layout: 'constrained'`** (already our global default) is the recommended layout "if you're not sure": the image shrinks to fit its container but never grows beyond its own size or a given `width`. Given `width`, Astro generates `srcset` entries up to 2× that width, so `width={300}` stays sharp on retina screens. **That makes `width` the right tool for keeping small images small.** CSS alone would leave the browser picking sizes for the full column.
- **`srcset`/`sizes` are generated automatically** with a layout set, and the docs say overriding them is "generally not needed". The caveat: the generated `sizes` assume the image is near full screen width on screens narrower than the image. For a 2400px screenshot in a 700px column on a 1440px screen, that means downloading a 1440px-wide version (×2 on retina) for a 700px slot. Keeping a hand-written `sizes` per bleed is still worth it for big images.
- **Never upscales** (since Astro 6). The Sharp service keeps GIF animation frames (`pages: -1`) and outputs looping animated WebP. `Picture` picks the fallback format from the source (PNG stays PNG, JPEG stays JPEG, GIF stays GIF) unless `fallbackFormat` is forced, as we do now.
- **`densities` can't be combined with a layout**, so the "assume this is a 2× capture" approach isn't available with `constrained`. Explicit `width` is the route.
- **Remote images:** `inferSize` measures them, but only for domains authorised in `image.domains`/`remotePatterns` (since 5.17.3). Public-folder images are never optimised or measured. See [Remote images](#remote-images).
- **`priority`** sets eager loading and high fetch priority for an above-the-fold image. Possibly useful for a lead image, not needed by default.
- **Native HTML for dark images:** `<picture><source media="(prefers-color-scheme: dark)">` only follows the OS setting, not the site's theme switcher (a `media` query can't read `data-theme`). So it can't be used here, and two images with CSS hiding one (Astro Editor's approach) is the right one.

### Astro Editor's `Screenshot` (reference, `~/dev/astro-editor/website/`)

- `src/plugins/screenshot-images.ts` is a Sätteri **mdast** plugin, MDX only. A lone `*.screenshot.png` image becomes the `Screenshot` component with injected imports. It finds a `.dark` sibling with `existsSync` relative to the MDX file and passes the title as `caption`.
- `src/components/Screenshot.astro` renders both images. CSS hides one via `:root[data-theme]`, plus a `prefers-color-scheme` fallback we don't need, because this site's `BaseHead` always sets `data-theme` to the resolved theme. It assumes 2× captures and shows them at half their pixel width. Zoom is a `<dialog>` opened with invoker commands (`commandfor`/`command="show-modal"`), with no JavaScript.

### Other systems that touch images

- **Lightbox** (`src/components/layout/Lightbox.astro`): a global delegated click handler on any `img[alt]` that isn't inside something interactive (or opted out with `data-no-lightbox`). It draws `img.src` onto a canvas. It uses `src` rather than `currentSrc`, so it shows the fallback file, not the best format. Only the visible variant can be clicked, so theme-correctness comes for free.
- **Invoker commands** (for a no-JS lightbox) have been Baseline since December 2025: Chrome 135, Firefox 144, Safari 26.2. In older browsers the button does nothing, so the image just doesn't zoom. Other quirks: one `<dialog>` per image in the markup, and keeping the zoom dialog out of feeds and Pagefind.
- **Feeds** (`src/utils/feed-html.ts`): collapse `<picture>` to one `<img>` and turn the `caption` attribute into a plain-text `<figcaption>`. Classes and styles are stripped, so a hidden dark copy would appear in readers unless removed.
- **Bleed** only works in articles (`.longform-prose` is a three-column grid). Notes are a single column.

### Remote images

What "authorise" means: `image.remotePatterns` (or `image.domains`) lists hosts whose images Astro may download and process. `remotePatterns: [{ protocol: 'https' }]` authorises every HTTPS host. Astro then fetches each remote image at build time, optimises it like a local one and serves the copy from our domain. The Astro docs call the list "an extra layer of safety". The real risk is on-demand rendering, where the `/_image` endpoint could be made to fetch and transform arbitrary URLs. For a fully static site where I write every URL, authorising everything carries little risk. The usual practice, and every docs example, is to list the specific CDNs or CMS hosts you use. We already authorise `pbs.twimg.com` for tweets.

The options for images in my content:

1. **Astro defaults (nothing authorised).** The image is hotlinked: an unoptimised `<img>` pointing at someone else's server. Astro can't measure it, so `width` and `height` must be typed by hand. If it disappears later, the post shows a broken image.
2. **Authorise all HTTPS.** Optimised and measured automatically, and served from our domain. But a dead or rate-limited image **fails the build**: `Failed to retrieve remote image dimensions`.
3. **Mirror it with `mirrorImage`** (`src/utils/mirrorImage.ts`). This is the site's own answer to exactly this question, already used for link-preview images and book covers. It downloads at build time, re-encodes to WebP, measures, caches in `node_modules/.astro/mirrored-images/` (persisted by CI) and serves from our domain. A failure falls back to no image instead of failing the build. Its header comment records why hotlinking was abandoned (404s, rate limits, changing URLs, third-party hits on every view) and why Astro's `Image` was deliberately avoided for remote images.

Recommendation: **3**. It's the behaviour the site already settled on, and it keeps remote images working after the original disappears. Open detail: for an image I deliberately put in a post, should a failed first fetch fail the build (I'd want to know) rather than silently show nothing?

### Build caching and incremental builds

From `docs/developer/deployment.md`. As long as `BasicImage` still renders Astro's `Picture`/`Image` (or a plain `<img>`), Astro's content-addressed image cache in `node_modules/.astro/` keeps working: unchanged images aren't re-encoded. Variants add one more image to encode per variant, cached the same way.

One interaction to design for: **incremental builds reuse a page when its entry's content digest and the code it imports are unchanged.** If light/dark siblings are found by checking the disk at MDX compile time (Astro Editor's approach), adding `photo.dark.png` to an existing post changes neither, so the page keeps rendering without it until the post is edited or `--force` is used. The same applies in dev until the file is saved again. Resolving through `import.meta.glob` (as `BasicImage` does now for string paths) puts the asset folder in the component's dependencies, so a new file re-renders pages. Images stay cached either way, so the cost is re-rendering HTML.

## Open questions

Besides the **Decide:** points in the proposed usage:

1. **Passing props through (C4).** Proposal: anything `BasicImage` doesn't use goes to the Astro component, spread after our defaults so a passed value wins (`sizes`, `loading`, `formats`, `widths`, `layout`…). `class` is merged with ours, not replaced. With variants, passed props apply to both images. Nothing targets the `<figure>`: wrap it if that's ever needed. Does that match what you had in mind?
2. **Output formats.** The current `avif + webp + jpg` set was never revisited, and `fallbackFormat="jpg"` was a size fix with side effects (GIFs, transparency, feeds). WebP has worked in every browser since 2020. Options:
   - Keep `Picture` with `avif + webp`, falling back to `webp` instead of `jpg`.
   - Switch to plain `Image` in `webp` only: one ladder per image instead of three, faster builds, transparency and GIF animation kept, and the GIF branch goes. Feed readers would get WebP, which modern ones handle.

   AVIF's extra saving over WebP is smallest on flat-colour screenshots, it's slow to encode, and it can soften small text. Worth comparing on two or three real screenshots before deciding.
3. **Lightbox:** keep the current canvas script (fixing `src` → `currentSrc`) or move to `<dialog>` + invoker commands? Open every figure image, or only those shown smaller than their real size? Gets its own phase either way.
4. **What does right-click → save give you?** It's whichever generated version the browser picked, at a screen-appropriate width, not the original file. Good enough, or should the lightbox give access to the largest version?
5. **Relative paths in `<BasicImage src="../../assets/…">`** (C1): worth supporting so markdown and component paths match?
6. **Adding a variant to an existing post** (see build caching above): does it need to just work, or is "touch the post, or build with `--force`" acceptable?

## Implementation questions (parked)

- Mdast plugin (Astro Editor's approach: decide everything at parse time, inject imports, check siblings on disk) versus keeping the HAST remap and resolving inside the component. Relative paths in `<BasicImage>` point towards the mdast plugin. Incremental-build freshness points towards resolving in the component.
- Alt-text option parsing (M6) belongs wherever the alt text is first seen: the existing HAST caption plugin, or a new mdast plugin.
- Whether `sizes` can be simplified (one rule per bleed) rather than dropped.
- Typing the pass-through props against Astro's own `Picture`/`Image` prop types.
- Tests for the alt-option parser and the variant rules. Styleguide and `docs/developer/content-authoring.md` updates. Migrating the existing direct `<BasicImage>` uses and the two styleguides.
