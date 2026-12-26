# Content System Architecture

Technical implementation of content collections, RSS feeds and build-time content generation.

## Content Collections

The site uses Astro's content collections with **glob loaders** and **inline-commented schemas** in `src/content.config.ts`.

### Collection Configuration

Six collections are defined in `src/content.config.ts` (the single source of truth for schemas, which carry inline comments):

- **`articles`** and **`notes`** — markdown/MDX via a `glob` loader.
- **`projects`** — the "things I've made" surfaced on `/making`, markdown/MDX via a `glob` loader (see below).
- **`toolboxPages`** — external data via a `file` loader (see below).
- **`series`** — article-series metadata via a `file` loader from `src/content/series.json` (schema `{ id, name, intro? }`). Drives the "part of a series" callout (`SeriesCallout`); articles opt in via the optional `series` frontmatter field, a reference to this collection.
- **`books`** — records read from my AT Protocol PDS at build time via `atprotoLoader`. See [atproto-data.md](./atproto-data.md).

### Glob Loader Behavior

- **Pattern:** `**/[^_]*.{md,mdx}` - Matches all `.md` and `.mdx` files except those starting with underscore
- **Ignored files:** Anything starting with `_`
- **Naming pattern:** `YYYY-MM-DD-descriptive-slug.{md,mdx}` format

See `content-authoring.md` for file naming conventions and schema reference.

### Toolbox Pages Collection

The `toolboxPages` collection uses a JSON loader via Astro's `file()` loader:

- **Source:** `scripts/get-toolbox-json.ts` (run via `bun run scrape-toolbox`) — two unauthenticated fetches, joined on the Notion page UUID: the betterat.work `/tool/` index (super.so embeds a Notion-ish recordMap as Next.js RSC flight data, giving title/slug/UUID/icon/cover/dates/order) and Notion's unofficial v3 `queryCollection` API (giving category and summary). Background: [#47](https://github.com/dannysmith/dannyis-astro/issues/47)
- **Auto-refresh:** `.github/workflows/update-toolbox.yml` runs the scrape on a weekly cron (and on demand) and commits any changes
- **Data file:** `src/content/toolboxPages.json` — entry `id` is the URL slug; `emoji`/`iconUrl` are mutually exclusive representations of the page icon
- **Consumption:** the `/toolbox` page, rendered with the `ToolCard` component (also renderable anywhere in MDX via the `ContentCard` dispatcher)
- **Pattern:** JSON loader enables sourcing external API data at build time

### Projects Collection

The `projects` collection powers the `/making` page — a showcase of things Danny has made. It uses a `glob` md/mdx loader over `src/content/projects/`, and each project's markdown body is rendered inline. There are **no per-project routes**.

- **Files:** named by slug (e.g. `astro-editor.md`, no date prefix); the filename is the project `id` and its `/making#<id>` anchor.
- **Schema:** `title`, `byline`, three status axes (`stage`, `audience`, optional `kind`), `icon`/`image` (via `image()`), `website`/`github`, `featured`, `startDate`, `draft`. See the inline-commented source in `src/content.config.ts`.
- **Ordering:** `getSortedProjects()` (`src/utils/content.ts`) drops drafts and sorts by `startDate` (newest first, undated on top). Consumed by `/making` and the `llms.txt` feed.
- **Components:** `ProjectCard` renders a project — default is a medium card, `full` renders the inline markdown body (used on `/making`), `compact` is a small linked tile. `ProjectIcon` renders the square icon or a display-type monogram fallback.
- **Discovery:** listed in `llms.txt` and the sitemap, and `/making` emits an `ItemList` of `CreativeWork` JSON-LD. Deliberately **excluded from RSS/JSON feeds** — projects aren't dated posts.

### Content Filtering

Content is filtered based on `draft` and `styleguide` frontmatter flags in production builds. Development mode shows all content.

**Centralized utilities:** `src/utils/content.ts`

```typescript
import { filterContentForPage, filterContentForListing } from '@utils/content';

// For individual pages (allows styleguide pages)
const posts = filterContentForPage(await getCollection('articles'));

// For listings and RSS (excludes styleguide pages)
const posts = filterContentForListing(await getCollection('articles'));
```

**Filtering rules:**
- **Individual pages:** Excludes drafts in production, includes styleguide pages
- **Listings/RSS:** Excludes drafts AND styleguide pages in production
- **Development:** Includes drafts, always excludes styleguide from listings

**Used in:** RSS feeds, listing pages, individual page routes, OG image generation

### Reading Time Injection

Reading time is **NOT from SEO utilities** - it's injected automatically by a Sätteri plugin at build time.

**File:** `src/lib/satteri-reading-time.mjs`

**What it does:**
- Runs during markdown/MDX processing at build time
- Calculates reading time using the `reading-time` package (200 words per minute)
- Injects `minutesRead` into frontmatter automatically (via the `ctx.data.astro.frontmatter` bag)

**How to access:**
```typescript
// Option 1: From collection entries
const posts = await getCollection('articles');
const readingTime = posts[0].data.minutesRead; // "5 min read"

// Option 2: From rendered content
const { Content, remarkPluginFrontmatter } = await render(post);
const readingTime = remarkPluginFrontmatter.minutesRead; // "5 min read"
```

**Type:** String (e.g., `"3 min read"`), not a number

**Important notes:**
- Registered in `astro.config.mjs` in the `satteri()` processor's `mdastPlugins`
- Injected during markdown parsing, NOT from `@utils/seo` functions
- Located in `src/lib/` with other build-time utilities
- See JSDoc comments in the file for implementation details

## RSS Feed Implementation

Three full-content RSS feeds:

- `/rss.xml` - Combined articles + notes (`src/pages/rss.xml.ts`)
- `/rss/articles.xml` - Articles only (`src/pages/rss/articles.xml.ts`)
- `/rss/notes.xml` - Notes only (`src/pages/rss/notes.xml.ts`)

The endpoints only choose entries (via `filterContentForListing`) and the channel's title and description. The rest is in two files:

- **`src/pages/rss/_feed.ts` — `feedResponse({ title, description, entries, url })`** builds the whole feed. It sits beside the endpoints, not in `src/utils`, because it renders a component (utils are leaf dependencies). The `_` prefix keeps Astro from routing it.
  - **Channel:** `language`, `image` and an `atom:link` self link.
  - **Items, newest first:** `description` (frontmatter, or the same `generateSummary` fallback the page uses), `category` from tags, `dc:creator`, and the full content.

  Each item's content is the `FeedItem` component (`src/components/layout/FeedItem.astro`), rendered with Astro's experimental Container API. It's the MDX body framed by what its page shows around it, since readers see only the item:
  - the "originally published on Medium" note for external articles
  - a note's `sourceURL` embed
  - an article's cover and series callout
  - a one-line footer with links to the web and markdown versions and a reply-by-email link

  It renders with `Astro.locals.feed` set to `true`, so a component can output simpler markup for feeds (`if (Astro.locals.feed) …`). Framework components (React demos) can't render in the container, so a placeholder renderer claims them and they become a link to the post. Item links and guids are the post URLs and must never change, or readers show the items as new.
- **`src/utils/feed-html.ts` — `cleanFeedHtml(html, link)`** makes the rendered HTML hold up in feed readers. Readers have none of the site's CSS or JS, sanitise heavily (dropping `script`/`style`, stripping `class`/`style`, removing `div`/`span`/`svg`/`input` tags, hiding or deleting `hidden` content), and RSS has no base URL. This pass:
  - makes URLs absolute and collapses `<picture>`/`srcset` to one `<img>`: the largest `srcset` candidate up to 1400px wide, not Astro's full-size original
  - turns Expressive Code, `md preview` and `tree` blocks into plain `<pre><code>` blocks
  - removes the hidden copy of a `BasicImage` with light and dark variants (`data-theme-alternate`), so readers get the image as written
  - swaps Mermaid diagrams for their RSS-only image (see `satteriMermaid` under [Markdown Plugins Configuration](#markdown-plugins-configuration)), and interactive islands for a link to the post
  - removes scripts, buttons, icon SVGs and screen-reader-only text
  - uses `fn:N` / `fnref:N` footnote ids, which readers with footnote popovers look for
  - unwraps leftover custom elements and strips presentational attributes

  It's a pure function, unit-tested in `tests/unit/feed-html.test.ts`.

**Components with feed versions:** these check `Astro.locals.feed` and output plain HTML:
- `Callout` is a `<blockquote>` with its emoji and title as a bold first line.
- `Tweet` is a `<blockquote>` ending with an attribution line.
- `BookmarkCard` is a paragraph (linked title, description, facts), plus its banner image.
- `Tabs` / `TabItem` show every panel in turn under a bold label.
- Video embeds (YouTube and Vimeo via `Embed`, plus `Loom` and `LCVid`) render `FeedEmbed`: a player iframe with a plain link as its fallback content.
- Gists (via `Embed`) are a link.

Every iframe in a feed is followed by a link. The cleanup pass moves an iframe's fallback content out to a paragraph after it, or links to its source if it has none. So readers that strip iframes still have something to follow.

**Adding a component:** most need nothing, because the cleanup pass handles generic markup. Check the component in the built feed. If its content relies on CSS or JS to make sense (hidden panels, background images, content in attributes), give it a feed branch on `Astro.locals.feed` that outputs plain HTML. Swapping the outer tag (`const Tag = feed ? 'blockquote' : 'aside'`) often covers most of it. Any embed should include a plain link, which `FeedEmbed` does for iframes.

## SEO

See `seo.md`

## OpenGraph Image Generation

**Automatic generation** for all content at build time.

### Implementation

Dynamic generation using `satori` + `@resvg/resvg-js`. There's no fallback renderer: if an image fails to render (a broken template, a missing font), the build fails.

**Files:**

- `src/pages/writing/[...slug]/og-image.png.ts` - Articles
- `src/pages/notes/[...slug]/og-image.png.ts` - Notes
- `src/pages/[...page]/og-image.png.ts` - Standalone pages registered in `src/config/og-images.ts` (anything unregistered uses the static `/og-default.png`)

**Note:** `@resvg/resvg-js` is excluded from Vite optimization in `astro.config.mjs` (see [architecture-guide.md § Dynamic API Endpoints](./architecture-guide.md#dynamic-api-endpoints)).

### Features

- Build-time creation via TypeScript endpoints
- Proper sizing for social platforms (1200x630)
- No manual configuration needed per article/note

## Dynamic API Endpoints

TypeScript files with special extensions generate dynamic content:

**Markdown Export (.md.ts):**

```
src/pages/writing/[...slug].md.ts  → Markdown version of articles
src/pages/notes/[...slug].md.ts    → Markdown version of notes
```

These are API routes that return `.md` files on request. Both build their output with `postMarkdown()` in `src/utils/content-markdown.ts`.

**Image Generation (.png.ts):**

```
src/pages/writing/[...slug]/og-image.png.ts  → OG images for articles
src/pages/notes/[...slug]/og-image.png.ts    → OG images for notes
```

See [architecture-guide.md § Dynamic API Endpoints](./architecture-guide.md#dynamic-api-endpoints) for details.

### Markdown Export Limitations

Markdown export endpoints (`.md.ts` files) emit the post's source body (minus its leading MDX imports) under the title, a byline with the published/updated dates and canonical URL, and a pointer to `llms.txt`. Their main readers are coding agents that send `Accept: text/markdown`, and people using the "copy as markdown" button.

URLs are made absolute so the file works wherever it's read or pasted, but code blocks and inline code are left as written:

- Relative image paths (`../../assets/articles/foo.png`) point at the image's built file (`https://danny.is/_astro/foo.<hash>.png`). Reading the image's `src` is what makes Astro keep the original in the build, so this only works for images in `src/assets`.
- Root-relative links and `href`/`src` attributes (`/writing/foo`) get the site's origin.

**Important limitation:** MDX component tags remain inline as-is in the exported markdown. Images passed to a component as an imported variable (`<Image src={shot} />`) have no usable URL.

**Example:**

- Source MDX: `<Callout type="info">This is important</Callout>`
- Exported markdown: `<Callout type="info">This is important</Callout>` (unchanged)

**Purpose:** Sharing content, not round-tripping to source. The exported markdown contains the MDX components but won't render them without the component definitions.

## Content Summary Generation

**Automatic summaries** for content cards and previews.

### Summary Priority

1. Frontmatter `description` (if provided)
2. Extracted first meaningful paragraph
3. Title as fallback

### Utility Functions

`src/utils/content-summary.ts` exposes `generateSummary(entry, maxLength)` (accepts articles, notes and projects; used by `ArticleCard`, `ProjectCard`, `CompactNoteCard` and the Note layout) plus its helpers for stripping leading MDX ESM and elements, extracting the first meaningful paragraph, sentence-aware truncation, and validation. See the file for signatures.

## Markdown Plugins Configuration

Markdown and MDX are processed by **[Sätteri](https://satteri.bruits.org/)** (Astro's native Rust-based pipeline, the default since Astro 7), configured as `markdown.processor: satteri({...})` in `astro.config.mjs`. All plugins are custom, live in `src/lib/satteri-*.mjs`, and each has a unit suite in `tests/unit/` driving the real Sätteri compile API. Remark/rehype plugins do NOT run under Sätteri — its plugin model is `defineMdastPlugin`/`defineHastPlugin` with read-only nodes mutated via a `ctx` object (see the JSDoc in any plugin, and the API learnings recorded in the plugin files' comments).

**File:** `astro.config.mjs`

### Pipeline order

MDAST plugins run first (array order), then MDAST→HAST conversion, then HAST plugins. Expressive Code hooks in via its own Sätteri-aware HAST plugin, and the built-in image-collection and heading-IDs passes run *after* user plugins (hardcoded).

**MDAST plugins:**

- `satteriReadingTime` - Injects `minutesRead` into frontmatter (registered first so it measures the document before ESM injection)
- `satteriFootnoteDetector` - Flags whether content contains footnotes (`hasFootnotes`)
- `satteriMdxImports` - Injects the `@components/mdx` barrel import into every `.mdx` file (replaces the old `astro-auto-import` integration) AND auto-applies `MDX_COMPONENT_REMAPPING` to routed MDX pages using `Page.astro`
- `satteriMarkdownImages` - In `.mdx`, turns each paragraph of only images into one `<BasicImage>` per image: local paths become imports, `|` options at the end of the alt become props, the title becomes caption children (parsed as inline markdown), and `.light`/`.dark` files beside the image are found with exact-path `import.meta.glob` expressions written into `lightSrc`/`darkSrc`. Also turns local path strings on hand-written `<BasicImage>` into imports. Inline and linked images are left to Astro's own `<Image>`
- `satteriMarkdownPreview` - Transforms ` ```md preview ` blocks into a `MarkdownBlock` component. The block renders its markdown with a separate, standalone Sätteri call (only `satteriExternalLinks` and `satteriListDensity`, footnotes off), and shows any frontmatter in a panel above the body (`src/lib/markdown-block/frontmatter.ts`)
- `satteriTreeBlock` - Transforms ` ```tree ` blocks into a `FileTree` component

**HAST plugins:**

- `satteriHeadingIdsPlugin` (from `@astrojs/markdown-satteri`, registered as a factory) - Adds IDs to headings early so the autolink plugin can read them; the built-in trailing run respects them
- `satteriAutolinkHeadings` - Appends an empty anchor to each heading (the `#` glyph is CSS-generated so TOC text stays clean)
- `satteriExternalLinks` - Adds `target="_blank" rel="noopener noreferrer"` to external links (SmartLink semantics: absolute http(s) URL whose host isn't danny.is or a subdomain)
- `satteriLightbox` - Wraps each plain markdown image in a button that opens it in a `<dialog>`, added at the end of the post. This is what makes images in `.md` zoom; in `.mdx` most images are already `BasicImage`, which does it itself (see [the image lightbox](./component-patterns.md#the-image-lightbox))
- `satteriListDensity` - Adds `long-list-items` class to lists with paragraph-like items
- `satteriMermaid` - Renders ` ```mermaid ` fences to inline SVG at **build time** (zero client JS) via `mermaid-isomorphic`. Theme-aware: sentinel colors from `src/config/mermaid.js` are rewritten to `--mermaid-*` variables defined in `src/styles/_mermaid.css` (see comments in those files for how and why). It also saves each diagram as an image **for RSS feeds only**, because readers strip inline SVG. The image is a 2x screenshot from the same render in the light colours, on white, saved as WebP in `node_modules/.astro/feed-images/` and served at `/feed-images/`. The site never uses these images; `cleanFeedHtml` swaps each diagram's SVG for its image. Only diagrams that can reach a feed get one: entries of the collections in `feedImages.collections` (articles and notes) that aren't styleguides. Everything else, like the styleguide's Mermaid snippets, skips the screenshot, which is the slow part of the render. The plugin learns a file's collection from `ctx.data.astro.collection`, which Astro only sets with `experimental.collectionMetadata` enabled. Without it no diagram gets a feed image and feeds fall back to a link to the post; the RSS smoke test catches that

**Which collection a file belongs to:** with `experimental.collectionMetadata` on, every Sätteri plugin can read `ctx.data.astro.collection` (`{ name, type, loader, descriptors }`). It's set for collection entries, MDX included, and `undefined` for pages and other Markdown outside a collection. Use it rather than matching on file paths. In unit tests, pass a collection name as the second argument of `astroData()` in `tests/unit/satteri-helpers.ts`

**Location rationale:** Build-time plugins are kept in `src/lib/` separate from runtime utilities (`src/utils/`) and one-off scripts (`scripts/`). They run during the build process before any component code executes.

## Build Configuration

**File:** `astro.config.mjs`

### Critical Settings

- **Redirects:** Configured in `src/config/redirects.ts` plus per-page `redirectURL` frontmatter (see [architecture-guide.md § Redirects](./architecture-guide.md#redirects))
- **Vite optimizations:** Excludes `@resvg/resvg-js`
- **Markdown plugins:** Sätteri processor + plugin configuration
- **`experimental.collectionMetadata`:** Gives Markdown plugins the collection of the file they're rendering. `satteriMermaid` depends on it (see above)
- **Expressive Code:** Custom theme loaded from `src/config/code-theme.json`, with no frame box-shadow

## External Dependencies

See `package.json` for the full list. The non-obvious ones:

- **Image generation** uses **satori** (JSX → SVG) then **@resvg/resvg-js** (SVG → PNG).
- **RSS** renders MDX via Astro's experimental **Container API**.
- Markdown processing is driven by the custom Sätteri plugins listed under [Markdown Plugins Configuration](#markdown-plugins-configuration) above. Mermaid diagrams render at build time via **mermaid-isomorphic** (headless Playwright browser).

## See Also

- [architecture-guide.md](./architecture-guide.md) - Core Principles for organizational rules
- [component-patterns.md](./component-patterns.md) - Card components and other component details
