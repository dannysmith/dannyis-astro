# Content Authoring Guide

Guide for creating and editing the CONTENT of articles and notes. For technical implementation details, see `content-system.md`.

## Content Types

**Articles** (`/writing/`) - Long-form content

- Location: `src/content/articles/`
- Assets: `src/assets/articles/`
- URL pattern: `https://danny.is/writing/[slug]/`
- Formats: `.md` or `.mdx`

**Notes** (`/notes/`) - Short-form updates and links

- Location: `src/content/notes/`
- Assets: `src/assets/notes/`
- URL pattern: `https://danny.is/notes/[slug]/`
- Formats: `.md` or `.mdx`

## File Naming

**Required format:**

```
YYYY-MM-DD-descriptive-slug.{md,mdx}
```

### Guidelines

- Use today's date unless specified otherwise
- Keep slugs concise but descriptive (3-6 words)
- Use kebab-case for consistency
- Files starting with underscore are ignored (use for drafts: `_draft-article.mdx`)

### Examples

```
✅ 2025-01-15-remote-work-tips.mdx
✅ 2024-12-01-quick-thought.md
❌ my-article.mdx (missing date)
❌ 01-15-2025-article.mdx (wrong date format)
❌ 2025-1-5-note.md (single-digit month/day)
```

## Frontmatter

**Articles - Required fields:**

```yaml
---
title: 'Article Title in Title Case'
pubDate: 2025-01-15
draft: true # Set false to publish
---
```

**Notes - Required fields:**

```yaml
---
title: 'Note Title'
pubDate: 2025-01-15
---
```

**Optional fields for both:** See `src/content.config.ts` for complete schema with inline comments explaining each field.

**Common optional fields:**

- `description` - SEO description (under 160 characters)
- `tags` - Array of tags (3-5 recommended)
- `cover` - Cover image path
- `coverAlt` - Cover image alt text
- `sourceURL` - For notes commenting on external content
- `series` - (articles) id of a series defined in `src/content/series.json` (add the series there first); renders a "part of a series" callout listing the other articles

**Reading time** is automatically calculated (no frontmatter needed).

## MDX Components

Every component exported from `src/components/mdx/index.ts` is **auto-imported** into all `.mdx` content (via the `satteri-mdx-imports` plugin, configured in `astro.config.mjs`). Just use them — no `import` line needed.

> **Don't import these explicitly.** Adding `import { Callout } from '@components/mdx';` to an `.mdx` file collides with the auto-injected import and breaks the build (`Identifier "Callout" has already been declared`). Only import things that _aren't_ in that barrel (e.g. image assets, or a one-off component from elsewhere).

### Common Components

**Embed** - Multi-platform embed (YouTube, Twitter, Vimeo, Loom):

```mdx
<Embed url="https://youtube.com/watch?v=example" />
```

**BookmarkCard** - Rich URL preview with Open Graph data:

```mdx
<BookmarkCard url="https://example.com/article" />
```

**Callout** - Highlighted information boxes:

```mdx
<Callout type="blue" emoji="💡" title="Pro Tip">
  Important information here
</Callout>
```

Types: `default`, `red`, `blue`, `green`, `orange`, `yellow`, `purple`

Icons: Use `emoji` for text emoji or `icon` for heroicons (e.g., `icon="heroicons:exclamation-triangle"`)

`largeHeading` (boolean, default `false`): gives the `title` more presence — a step larger with a hairline rule beneath — so it doesn't get lost above a long body. Needs a `title` to have any effect.

**Images** - In `.mdx`, a markdown image on its own line becomes a `BasicImage` figure, optimised to AVIF/WebP with a JPEG fallback:

```mdx
![Accessible alt text](../../assets/articles/photo.jpg 'Caption shown to readers')
![The Voicepad iPhone app|framed|300](../../assets/articles/voicepad-ios.png 'The *iPhone* app ([source](https://example.com))')
```

- **Caption:** the title (the quoted text after the path). It can hold inline markdown: links, emphasis, code.
- **Display options** go at the end of the alt text after `|`, in any order: a number (maximum width in CSS pixels), `framed` (a translucent mat with hairline edges around the image, not the caption, useful for screenshots whose edges blend into the page), and `fullbleed`, `leftbleed` or `rightbleed` (articles only). They're removed from the alt text. Only the end of the alt is read, so `Before | after` stays as it is.
- **Light and dark versions:** put a file named `photo.dark.jpg` beside `photo.jpg` and it replaces it in dark mode. For a dark original, add `photo.light.jpg` instead. The markdown doesn't change, and print and feeds get the file you wrote. Writing a `.light`/`.dark` path shows exactly that file in both themes.
- Remote URLs and files in `public/` (`/uploads/…`) are hotlinked as they are.
- An image inside a line of text or inside a link stays a plain optimised `<img>`, with no figure or caption. A linked image follows its link rather than opening the lightbox.

In `.md` files none of this applies: the title stays an HTML `title` attribute. Images there do still open in the lightbox.

**BasicImage** - The component behind markdown images, for things markdown doesn't cover (`height`, imported images, Astro props like `priority`) and for `.astro` files:

```mdx
<BasicImage src="/src/assets/articles/photo.jpg" alt="Full width" bleed="full" />
<BasicImage src="../../assets/articles/photo.jpg" alt="Accessible alt">
  Caption with *markdown*
</BasicImage>

import photo from '@assets/articles/photo.jpg'
import photoDark from '@assets/articles/photo-dark.jpg'

<BasicImage src={photo} darkSrc={photoDark} alt="Descriptive alt text" caption="A caption" />
```

`alt` is required (use `""` for decorative images). The caption is the `caption` prop or the children; put any credit or source in it. A `/src/assets/…`, `/assets/…`, `@assets/…` or relative path string is turned into an import at build time and picks up `.light`/`.dark` files like a markdown image; an imported image takes explicit `darkSrc`/`lightSrc`. In `.astro` files, import the image. Other props (`width`, `loading`, `class`…) pass through to the image.

**Image galleries** - Wrap two or more markdown images in a `<Grid>` for a side-by-side gallery. Captions and the lightbox still work, and the images flow into the grid's columns. `bleed="left" | "right" | "full"` breaks the grid out of the article column:

```mdx
<Grid columns={2}>
![Alt text](./one.jpg 'A caption')
![Alt text](./two.jpg 'Another caption')
</Grid>
```

**FileTree** - File/directory trees from a plain-text `tree` fenced code block (no import — a build-time markdown plugin renders it):

````md
```tree title="src/" {3}
src/
├── index.ts        # entry point
├── lib/
│   └── parse.ts
└── README.md
```
````

Write a standard `tree(1)`-style tree (Unicode, ASCII, or pipe-dash glyphs all work, so it stays readable on GitHub). Folders (trailing `/` or having children) collapse on click; icons are coloured by file type. Meta attributes: `title="..."`, `frame="none"`, and `{2,5-7}` to highlight rows. Comments after `#` render as inline markdown (links work), and a literal `...` row becomes an "and more" indicator.

**Typography components:**

```mdx
<IntroParagraph>Opening paragraph with special styling</IntroParagraph>
<SmallCaps>Formatted in small capitals</SmallCaps>
<Highlight>Inline highlighted text</Highlight>
```

**Other components:**

- `Accordion` - Expandable content sections
- `ButtonLink` - Call-to-action button links
- `Grid` - Layout component for organizing content
- `Loom` - Loom video embeds
- `Notion` - Notion page links with auto title fetching
- `Spacer` - Vertical spacing control

TypeScript will show available props. See `src/components/mdx/index.ts` for complete list and `src/components/mdx/[component].astro` for implementation details.

## Images

### Adding Images

**Article images:** `src/assets/articles/[article-slug]/photo.jpg`

**Note images:** `src/assets/notes/[note-slug]/photo.jpg`

**General images:** `src/assets/`

### Using Images

Use a markdown image with a relative path, or `BasicImage` when markdown isn't enough. Both are described under [MDX Components](#mdx-components) above, with captions, display options and light/dark versions. Always provide descriptive alt text.

### Cover Images

Add to frontmatter — `cover` is resolved by Astro's image pipeline, so use a path relative to the file:

```yaml
---
cover: ./path/to/cover-image.jpg
coverAlt: 'Descriptive alt text for accessibility'
---
```

## Publishing Workflow

### Content Creation Steps

1. **Create file** with proper naming (`YYYY-MM-DD-slug.mdx`)
2. **Add frontmatter** with required fields (title, pubDate)
3. **Set `draft: true`** initially
4. **Write content** using MDX components
5. **Add images** to assets directory
6. **Test locally** with `bun run dev`
7. **Run quality checks** with `bun run check:all`
8. **Set `draft: false`** to publish
9. **Commit and push** to deploy

### Pre-Publishing Checklist

**For Articles:**

- [ ] Compelling description under 160 characters
- [ ] Proper heading hierarchy (H1 → H2 → H3, no skipping)
- [ ] Cover image with descriptive alt text
- [ ] Tags are relevant and not excessive (3-5 recommended)
- [ ] All images have alt text
- [ ] External links open in new tabs (automatic for markdown)
- [ ] Reading time appears (auto-calculated)
- [ ] `draft: false` set in frontmatter

**For Notes:**

- [ ] Clear, concise title
- [ ] `sourceURL` included if commenting on external content
- [ ] Relevant tags (3-5 maximum)
- [ ] Any images have alt text
- [ ] `draft: false` set in frontmatter

**All Content:**

- [ ] `bun run check:all` passes (types, format, lint, tests)
- [ ] Content renders correctly in dev mode
- [ ] Links work as expected
- [ ] MDX components render properly

### Creating Content

Notes and articles are created manually — add a new `.md`/`.mdx` file under `src/content/notes/` or `src/content/articles/` following the naming and frontmatter conventions above. There is no CLI generator.

For standalone pages (like `/now` or `/colophon`) rather than articles or notes, see [architecture-guide.md § Pages & Layouts](./architecture-guide.md#pages--layouts).
