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
- **The file named in the markdown must exist.** If it doesn't, that's an error to fix in the markdown, whatever `.light`/`.dark` files happen to sit beside it. There's no "virtual base" logic (M5).
- **Alt-text options:** one spelling each (`framed`, `fullbleed`, `leftbleed`, `rightbleed`, a plain number for width). Height stays component-only. Recognised options are removed from the alt text on this site. In other tools they show as typed, which isn't semantically terrible (M6).
- **Unknown props go to the image, not the figure.** `BasicImage` is meant as a near drop-in for Astro's `Picture`/`Image` or a plain `<img>` that happens to wrap its image in a figure. So anything it doesn't handle itself goes to the image component, after our defaults so a passed value wins. `class` is merged with ours, not replaced (C4).
- **Remote images are hotlinked.** A remote URL I write renders as a plain `<img>` pointing at the remote host: not downloaded, not optimised, not mirrored. That's different from what `mirrorImage` does for bookmark cards and book covers, where the site fetches images I never chose. If I want a remote image to live on my site, I'll download it and add it like any other (C6).
- **Adding a variant in `bun run dev` needs at most a page refresh**, never a dev server restart. In builds, editing the post to bust its cache is acceptable, and better than complicating the caching. Building with `--force` (a full rebuild) is not acceptable. Whatever is simplest within that.
- **Formats: stay with `Picture`, serving AVIF → WebP, with a JPEG `<img>` as the last resort.** The JPEG fallback only reaches old browsers and simple tools (old feed readers and the like), where transparency doesn't matter. Drop the redundant `image/jpeg` `<source>`. GIFs keep a special case so they still animate: either the GIF itself or an animated format that works (e.g. WebP), decided by experiment.
- **`BasicImage` is "dumb".** It renders `src` plus optional `darkSrc`/`lightSrc` and decides only what shows in which theme. Finding variant files is the markdown route's job. Which mechanism does that is still to be tested (see [Where variant lookup lives](#where-variant-lookup-lives)).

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

With only those two files, `![…](../../assets/articles/ae-sidebar.png)` is an error: the file it names doesn't exist. Swapping always starts from a real file.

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
- **One spelling per option**, no hyphenated alternatives. **No height in markdown:** Obsidian's `|300x200` isn't supported, and height is component-only.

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

All three render the same as **M1**. Whether theme variants (M4) are found automatically for path strings depends on where variant lookup lives (see the architecture idea under open questions). **Decide:** also allow relative paths in MDX (`src="../../assets/…"`), so markdown and component use the same paths? Possible if a build plugin rewrites them, as it would for markdown images.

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
- **Any prop `BasicImage` doesn't use itself is passed through** to the image: Astro's own props (`priority`, `quality`, `fit`, `position`, `layout`…) and plain HTML attributes (`data-*`, `loading`…), which Astro puts on the `<img>`.
- Passed props are spread **after** our defaults, so they win (`sizes`, `loading`, `formats`, `widths`…). `class` is merged with ours. With variants, passed props apply to both images.
- Nothing is passed to the `<figure>`. `BasicImage` is a near drop-in for `Picture`/`Image`/`<img>` that happens to wrap its image in a figure.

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

- **Remote URLs are hotlinked:** a plain `<img>` pointing at the remote host, not downloaded or optimised. This is what Astro itself does for hosts that aren't authorised.
- **Public paths** (`/uploads/…`) are a plain `<img>` too. Astro never optimises `public/`.
- `width`/`height` are optional for both and passed straight to the `<img>`. Without them the browser can't reserve space before the image loads, which is acceptable for something this rare. The made-up 800×400 default goes (it came in with a 2025 CSS refactor to stop build errors, not for any deeper reason).
- Caption, frame, bleed and the lightbox work as for any other image. There are no theme variants for either.
- This holds even for hosts in `image.remotePatterns` (currently `pbs.twimg.com`, for tweets), so authorising a host for a component never changes what a content image does.

**C7. Final props.**

| Prop | Notes |
| --- | --- |
| `src` | Required. Any form in C1/C6. |
| `alt` | Required. `""` for a decorative image. |
| `caption` | Markdown allowed (or children, see C3). |
| `width` | Maximum display width in CSS pixels. |
| `height` | Passed through. Optional for remote/public images; crops local ones (C4). |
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

How Astro treats remote images depends on whether the host is authorised in `image.domains`/`image.remotePatterns`:

- **Authorised:** Astro downloads the image at build time, optimises it like a local one and serves its own copy from our domain. It can measure it (`inferSize`), but a dead or rate-limited image **fails the build** (`Failed to retrieve remote image dimensions`). `remotePatterns: [{ protocol: 'https' }]` would authorise every HTTPS host. The docs call the list "an extra layer of safety", which matters mostly for sites that render on request, where the `/_image` endpoint could be made to fetch arbitrary URLs. Their examples all list specific CDN or CMS hosts.
- **Not authorised (the default):** `Image`/`Picture` render an `<img>` pointing at the remote URL, unoptimised. Width and height must be given by hand (`inferSize` is refused for unauthorised hosts).

`mirrorImage` (`src/utils/mirrorImage.ts`) is the site's own build-time download-and-cache for images it fetches itself (link previews, book covers). Its header comment records why hotlinking those was abandoned. Content images are a different case: I chose them, so hotlinking is what I'd expect (see decisions).

### Build caching and incremental builds

From `docs/developer/deployment.md`. As long as `BasicImage` still renders Astro's `Picture`/`Image` (or a plain `<img>`), Astro's content-addressed image cache in `node_modules/.astro/` keeps working: unchanged images aren't re-encoded. Variants add one more image to encode per variant, cached the same way.

One interaction to design for: **incremental builds reuse a page when its entry's content digest and the code it imports are unchanged.** If light/dark siblings are found by checking the disk at MDX compile time (Astro Editor's approach), adding `photo.dark.png` to an existing post changes neither, so the page keeps rendering without it until the post is edited or `--force` is used. The same applies in dev until the file is saved again. Resolving through `import.meta.glob` (as `BasicImage` does now for string paths) puts the asset folder in the component's dependencies, so a new file re-renders pages. Images stay cached either way, so the cost is re-rendering HTML.

### Image vs Picture, formats and srcset

**`Image`** renders one `<img>` in one format (WebP by default). With our `constrained` layout it gets a `srcset` of widths and a `sizes`:

```html
<img src="/_astro/shot.webp" srcset="/_astro/shot_640.webp 640w, /_astro/shot_828.webp 828w, /_astro/shot_1280.webp 1280w"
     sizes="(min-width: 768px) 700px, 100vw" width="1280" height="800" loading="lazy" decoding="async" alt="…">
```

**`Picture`** renders a `<picture>` with one `<source type>` per entry in `formats`, each with its own width ladder, then an `<img>` in `fallbackFormat` with its own ladder. The browser takes the first `<source>` whose type it supports and ignores the rest. Astro's own docs example is `formats={['avif', 'webp']}` with the fallback left as the source format (PNG stays PNG, JPEG stays JPEG, GIF stays GIF).

What we output today, for one 892px screenshot (`/writing/margin-annotations/`):

```html
<picture>
  <source type="image/avif" srcset="…640w.avif, …750w.avif, …828w.avif, …892w.avif" sizes="(min-width: 768px) 700px, 100vw">
  <source type="image/webp" srcset="…640w.webp, …750w.webp, …828w.webp, …892w.webp" sizes="…">
  <source type="image/jpeg" srcset="…640w.jpg, …750w.jpg, …828w.jpg, …892w.jpg" sizes="…">
  <img src="…892w.jpg" srcset="…the same four jpgs…" sizes="…" width="892" height="360" loading="lazy" decoding="async" alt="…">
</picture>
```

- **The browser downloads exactly one file.** Each format having its own full ladder is correct: the browser picks format first, then width (from `sizes` × screen density). The number of generated files only costs build time and deploy size, never visitors.
- **The widths** come from Astro's `image.breakpoints` (640, 750, 828, 1080, 1280, 1668, 2048, 2560 for local images), keeping only those smaller than the image plus the image's own width. Nine is what a large screenshot gets. That's standard.
- **The `image/jpeg` `<source>` is redundant.** The `<img>` is already JPEG, and Astro de-duplicates the files.
- **Web practice** (web.dev, MDN): put the most efficient formats first (AVIF, then WebP) and keep a universally readable `<img>` last, with `type` on each `<source>` so the browser skips the ones it can't use without downloading them. AVIF support is around 93–95%, WebP around 96–97%. In practice the final fallback is used by old browsers, email clients, feed readers and scrapers.
- **History:** the AVIF/WebP/JPEG set has been in `BasicImage` since its first version (August 2025). The site never served WebP only.

### Learned in phase 1

- **Typing against `Picture`.** Its props are a union (local or remote `src`, `widths` or `densities`), so a plain `Omit<…, 'src' | 'alt'>` merges the members and breaks. `BasicImage` omits from each member separately. Typos like `framd` are caught. A missing `alt` errors too, though the message talks about `width`/`height` because TypeScript reports it against the remote branch.
- **`sizes` and `width`.** With an explicit `width`, Astro's own `sizes` (`(min-width: 300px) 300px, 100vw`) is already right, and our 700px one made browsers fetch a file twice as big as needed. `BasicImage` now only sets `sizes` when no width is given.
- **Bleed placement lives in the article layout.** `Article.astro` places `.bleed-left`, `.bleed-right` and `.bleed-full` (next to the old `.full-bleed`), so `BasicImage` and `Grid` only add a class. The `!important` grid-column overrides in both components are gone.
- **GIF detection** now uses the image's `format`, so imported GIFs also get the plain `<img>`. Before, only string paths ending in `.gif` did.
- **There was no `class` to merge.** `BasicImage` sets no class on `Picture`, and Astro puts a passed `class` on the `<img>`, so `class` simply passes through.

### Learned in phase 3

- **The swap works as planned in Chromium.** With the OS in light or dark mode, only the active image is downloaded. Toggling the theme loads the other one when it first shows. Printing in dark mode shows and loads `src`.
- **Without JavaScript, both images download.** The right one shows (the CSS falls back to `prefers-color-scheme` when there is no `data-theme`), but browsers ignore `loading="lazy"` when scripting is off, to stop it being used for tracking.
- **Print is only checked in Chromium.** The print rule displays `src` even if it was hidden, and it then loads. Whether every browser fetches a lazy image that only appears for print is untested.
- **Feeds** drop the image marked `data-theme-alternate`, so they get `src`, or `lightSrc` when both variants are given. `data-pagefind-ignore` keeps the alternate out of search. The `.md` routes and `llms.txt` work from the MDX source, so a hidden copy never reaches them.

### Learned in phase 4

- **Built as planned**, in `src/lib/satteri-markdown-images.mjs`. The `img` → `BasicImage` mapping, `satteri-image-caption.mjs`, `satteri-unwrap-images.mjs` and `BasicImage`'s asset glob are gone, and so is the feed's handling of a `caption` attribute, which nothing produces any more.
- **Hand-written `<BasicImage>` in MDX** with a `/src/assets/…`, `/assets/…` or relative path string gets an import and the same `.light`/`.dark` lookup as a markdown image. Relative paths came for free, which answers open question 4. Imported images still take explicit `darkSrc`/`lightSrc`.
- **Sätteri can't set `attributes` on a JSX element in place**, so the plugin replaces the element and keeps its children.
- **Glob characters in filenames.** Vite escapes the directory part of a glob but not the pattern, so the plugin escapes `()[]{}*?|!+@` in the lookup and keeps the real path as the key. Checked in dev with `cal (1).png` and `cal (1).dark.png`.
- **Dev:** adding or removing a variant shows on refresh, and a missing written path is a 500 (`ImageNotFound`).
- **Incremental build:** adding a new, unused image to `src/assets/articles` re-rendered nothing beyond what every build re-renders anyway. (A byte-identical copy of an existing image did re-render the posts using that image, because Astro deduplicates identical files.) What re-renders on every build is unrelated: listing pages, all OG images, the `Page.astro` pages and a couple of notes. `Page.astro` still globs all of `src/assets` for its `heroImage`, which affects only the ten or so routed `.mdx` pages.
- **Captions get smart quotes** now, like the rest of the post, since they're parsed with the post's markdown features.
- **Inline images keep any `|` options in their alt text**, since only lone images are parsed. Nobody writes options on an inline image, so this is left alone.
- **Linked and inline images** render through Astro's `<Image>` as a plain WebP `<img>`, valid HTML, and the lightbox already skips images inside links. There are none in content today.
- `generateSummary()` now strips image titles containing `)` and the empty link a linked image leaves.

### Learned in phase 2 (experiments)

**GIFs.** Run through `Picture`, an animated GIF's AVIF comes out as one still frame (Sharp can't write animated AVIF), so with AVIF first every modern browser would show it frozen. The WebP keeps every frame and loops (Astro sets `loop: 0` for GIF input), and the GIF fallback stays animated. On a 20-frame test GIF: GIF 156KB, animated WebP 104KB.

**AVIF on screenshots.** Encoded as Astro does (Sharp defaults: AVIF quality 50, WebP 80, JPEG 80) at the width a 2× screen fetches:

| Screenshot                 | PNG   | JPEG | WebP | AVIF |
| -------------------------- | ----- | ---- | ---- | ---- |
| Voicepad log (776w)        | 79KB  | 60KB | 34KB | 20KB |
| Voicepad details (1048w)   | 142KB | 92KB | 53KB | 32KB |
| Writing calendar (1280w)   | 181KB | 66KB | 36KB | 27KB |
| Obsidian daily note (1280w)| 204KB | 56KB | 71KB | 19KB |

At 3× zoom, AVIF's small text is as close to the PNG as WebP's, and coloured text is slightly crisper (Sharp's AVIF keeps full colour resolution; WebP halves it). No quality override needed.

**Variant lookup: the plugin-emitted glob works**, with one change. MDX only allows `import`/`export` statements, so `const x = import.meta.glob(…)` is a compile error. Instead each lookup is an expression right in the JSX attribute, globbing one exact path:

```jsx
<BasicImage
  src={__image0}
  alt="…"
  darkSrc={import.meta.glob("./photo.dark.png", { eager: true, import: 'default' })["./photo.dark.png"]}
/>
```

- **Dev:** adding `photo.dark.png` shows up on a plain page refresh. Removing it does too. No restart, no edit to the post.
- **Missing written path:** the plugin's `import` of it fails, so the page errors (500 in dev).
- **Incremental build:** adding a variant re-rendered that post's HTML page and no other (plus every `.md` route, which `src/utils/content-markdown.ts`'s own glob of all assets already causes; they're cheap). The new variant was in the output.
- **But only with `BasicImage`'s own glob narrowed.** `BasicImage` resolves `/src/assets/…` strings through `import.meta.glob('/src/assets/**/*')`, and nearly every page imports it, so adding *any* file under `src/assets` re-renders every page. That's true today and has nothing to do with variants. See "Approach for phases 3 and 4".

**Captions.** Sätteri exports `markdownToMdast`, so the plugin parses the title and puts its inline nodes straight in as the element's children. Links, emphasis and code render in the `<figcaption>`, through the site's own components (`a` → `SmartLink`). Feeds render `<Content />` without the component mapping (`src/components/layout/FeedItem.astro`), so markdown images reach them as plain `<img>` with a `caption` attribute. But the plugin writes `<BasicImage>` explicitly, which renders in feeds as it does on the page, so feeds get the markdown captions too.

**`|` in alt text** reaches the mdast plugin untouched. (Inside a GFM table cell it would split the cell, but a lone image can't be in a table.)

**Linked and inline images today** both go through the `img` → `BasicImage` mapping. A linked image becomes `<a><figure>…</figure></a>` (valid, if odd). An inline image becomes `<p>Some text <figure>…</figure> more text.</p>`, which is invalid HTML: the browser ends the paragraph at the figure. **With the mapping removed**, both fall back to Astro's own `<Image>`: one optimised WebP `<img>`, sized and valid in a link or a line of text.

**Other things found:**

- `generateSummary()` (`src/utils/content-summary.ts`) strips images with `!\[[^\]]*\]\([^)]+\)`, which stops at the first `)`. A caption containing a link leaves `and ")` in the auto-generated description, and a linked image leaves `[](https://…)`. Fix in phase 4.
- Since phase 1 passes unknown props through, a markdown image with a caption gets a bare `title` attribute: `satteri-image-caption.mjs` sets `title` to `null`, which arrives as `title={true}`. Harmless, and it goes away with that plugin in phase 4.
- External links in MDX get `target`, `rel` and `class` twice (`SmartLink` and `satteriExternalLinks` both add them). Not image-related; left alone.

## Approach for phases 3 and 4

Settled by the experiments:

1. **GIFs go through `Picture` with `formats={['webp']}` and `fallbackFormat="gif"`**: animated WebP, with the GIF as the `<img>`. The plain-`<img>` GIF branch goes. (The lightbox draws onto a canvas, which shows one frame: phase 6.)
2. **AVIF stays at default quality.**
3. **One Sätteri mdast plugin, `satteri-markdown-images.mjs`, turns markdown images in MDX into `<BasicImage>`.** For a paragraph whose content is only images (the same test `satteri-unwrap-images.mjs` uses today, so two images on consecutive lines still both convert), it replaces the paragraph with one `<BasicImage>` per image:
   - a local path (relative or `/src/assets/…`) is imported; remote URLs and `public/` paths pass through as strings;
   - `.light`/`.dark` siblings are looked up with exact-path globs in the attributes, as above; a path already naming a `.light`/`.dark` file gets no lookup;
   - alt options are parsed off the alt (M6);
   - the title becomes caption children via `markdownToMdast`.

   The prototype is in `docs/tasks-todo/temporary/satteri-markdown-images.prototype.mjs` (no alt options or tests yet).
4. **`BasicImage` takes the caption as children** (rendered in the `<figcaption>`), keeping the `caption` string prop for direct use.
5. **The `img` → `BasicImage` mapping is removed.** Linked and inline images then render through Astro's `<Image>`. `satteri-image-caption.mjs` and `satteri-unwrap-images.mjs` are both retired. Titles on inline images become ordinary `title` attributes again.
6. **`BasicImage`'s site-wide asset glob is dropped** (Danny agreed). Without it, adding an image re-renders only the posts that use it, instead of the whole site. That means no glob-resolved string paths in `BasicImage`: the plugin would also rewrite `src="/src/assets/…"` on hand-written `<BasicImage>` in MDX into an import, and `.astro` files (the styleguide) would import their images. Every form an author writes in MDX keeps working.

## Open questions

Besides the **Decide:** points in the proposed usage:

1. ~~**GIFs and AVIF text quality.**~~ Answered in phase 2: see above.
2. ~~**Lightbox:** keep the current canvas script (fixing `src` → `currentSrc`) or move to `<dialog>` + invoker commands?~~ Moved to #177, with options. Switching to `currentSrc` made the lightbox show the column-sized file, so this branch only restores full size.
3. **What does right-click → save give you?** It's whichever generated version the browser picked, at a screen-appropriate width, not the original file. Good enough, or should the lightbox give access to the largest version?
4. ~~**Relative paths in `<BasicImage src="../../assets/…">`** (C1): worth supporting so markdown and component paths match?~~ Supported in phase 4, since the plugin handles them like markdown paths.
5. ~~**Where variant lookup lives.**~~ Answered in phase 2: a Sätteri plugin writing exact-path globs (option 2 below).

### Architecture idea: a "dumb" BasicImage

`BasicImage` knows nothing about `.light`/`.dark` files on disk. It renders what it's given: `src`, plus optional `darkSrc`/`lightSrc`, and decides only what shows in which theme. Finding variants belongs to whatever turns `![alt](image.png)` into a `BasicImage`, as a separate step:

1. Markdown image → `BasicImage` props (path, alt, alt-text options, caption).
2. Look for variant files beside the path → add `darkSrc`/`lightSrc`.
3. Render `BasicImage` as normal.

With the component written directly, variants are always explicit: `<BasicImage src={img} darkSrc={imgDark} />`. This needs imports or `/src/assets/…` strings, since a bare relative string can't be resolved from a component.

### Where variant lookup lives

Candidates for steps 1–2, to be tested:

1. **Sätteri plugin checks the disk** (Astro Editor's approach). An mdast plugin replaces each lone markdown image with `<BasicImage>`, injects the imports, and checks for siblings with `existsSync`. Everything happens at build time in one place. But the check runs when the MDX is compiled, so a variant added later isn't seen until the post is saved again, and refreshing the page in dev isn't enough.
2. **Sätteri plugin emits a glob.** Same plugin, but instead of touching the disk it writes an `import.meta.glob('./photo.{light,dark}.png', { eager: true, import: 'default' })` into the MDX beside each image's import and passes the results as `darkSrc`/`lightSrc`. Vite resolves the glob and watches it, so a new variant invalidates just that post, in dev and in incremental builds. No disk access, no custom caching. **Front-runner**, if Vite handles `import.meta.glob` inside MDX ESM as expected.
3. **Thin wrapper component.** Markdown images map to a small component (instead of `BasicImage`) that parses the alt options, looks variants up in a site-wide `import.meta.glob('/src/assets/**/*')` and renders `BasicImage`. Plain Astro code and live in dev, but relative markdown paths reach components as already-imported `ImageMetadata`, so a plugin would still need to pass the original path along. Adding any asset would also re-render every page that uses it (HTML only; images stay cached).
4. **Lookup inside `BasicImage`** (the issue's original idea). Rejected: it's the logic the "dumb `BasicImage`" decision moves out.
5. **A Vite plugin with a virtual module** mapping each base image to its variants, rebuilt by the file watcher. Works, but it's custom machinery that does what `import.meta.glob` already does.

Options 1 and 2 also make the plugin the one place that sees the raw markdown image. It can parse the alt options (M6), turn the title into caption markdown passed as children (C3), and replace the paragraph with the component, so the `<p>` unwrapping isn't needed for these images. That could retire both existing HAST image plugins. Inline images (inside a run of text) are left alone. Linked images need checking: their paragraph's child is a link, not an image.

## Implementation questions (parked)

- If the plugin replaces the `img` → `BasicImage` remap, what renders linked images and inline images? Probably Astro's own markdown image handling, which may be fine.
- Whether `sizes` can be simplified (one rule per bleed) rather than dropped.
- Typing the pass-through props against Astro's own `Picture`/`Image` prop types.
- Tests for the alt-option parser and the variant rules. Styleguide and `docs/developer/content-authoring.md` updates. Migrating the existing direct `<BasicImage>` uses and the two styleguides.
