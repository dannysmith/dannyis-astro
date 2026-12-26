import { defineConfig, svgoOptimizer } from 'astro/config'
import mdx from '@astrojs/mdx'
import { napiImageService } from '@astrojs/image-napi'
import sitemap from '@astrojs/sitemap'

import { satteri, satteriHeadingIdsPlugin } from '@astrojs/markdown-satteri'
import { satteriMdxImports } from './src/lib/satteri-mdx-imports.mjs'
import { satteriReadingTime } from './src/lib/satteri-reading-time.mjs'
import { satteriFootnoteDetector } from './src/lib/satteri-footnote-detector.mjs'
import { satteriMarkdownPreview } from './src/lib/satteri-markdown-preview.mjs'
import { satteriTreeBlock } from './src/lib/satteri-tree-block.mjs'
import { satteriMarkdownImages } from './src/lib/satteri-markdown-images.mjs'
import { satteriLightbox } from './src/lib/satteri-lightbox.mjs'
import { satteriAutolinkHeadings } from './src/lib/satteri-autolink-headings.mjs'
import { satteriExternalLinks } from './src/lib/satteri-external-links.mjs'
import { satteriListDensity } from './src/lib/satteri-list-density.mjs'
import { satteriMermaid } from './src/lib/satteri-mermaid.mjs'
import { mermaidConfig, mermaidColorReplacements, mermaidFontCss } from './src/config/mermaid.js'
import { pagefind } from './src/lib/pagefind-integration.mjs'
import { cachedImages } from './src/lib/cached-images-integration.mjs'
import { MIRROR_CACHE_DIR, MIRROR_URL_BASE } from './src/utils/mirrorImage.ts'
import icon from 'astro-icon'
import { redirects } from './src/config/redirects.ts'

import { readFileSync } from 'fs'
import { fileURLToPath } from 'url'
import expressiveCode, { ExpressiveCodeTheme } from 'astro-expressive-code'

import react from '@astrojs/react'

// Load custom code theme
const codeThemeJson = readFileSync(
  new URL('./src/config/code-theme.json', import.meta.url),
  'utf-8',
)
const codeTheme = ExpressiveCodeTheme.fromJSONString(codeThemeJson)

// Auto-import every component the MDX barrel exports, so none of them ever
// need an explicit import in content. We derive the list from the barrel
// itself (single source of truth) and keep only PascalCase exports — this
// naturally excludes anything not meant to be hand-written as a `<Component>`.
// The list feeds the satteriMdxImports plugin registered in `markdown` below.
// Consequence: never explicitly import from `@components/mdx` in .mdx files —
// the auto-injected import would collide (duplicate declaration).
const mdxBarrelPath = './src/components/mdx/index.ts'
const mdxComponentNames = readFileSync(new URL(mdxBarrelPath, import.meta.url), 'utf-8')
  .match(/export\s*\{([^}]*)\}/)[1]
  .replace(/\/\/[^\n]*/g, '') // strip line comments (e.g. `// Typography`)
  .split(/[,\n]/)
  .map(name => name.trim())
  .filter(name => /^[A-Z][A-Za-z0-9]*$/.test(name))

// Diagram images made only for RSS feeds (readers strip inline SVG); the site
// never uses them. Kept in Astro's cache directory so CI persists them, and
// served at their own path so they're never mistaken for site images.
const FEED_IMAGES_DIR = fileURLToPath(
  new URL('./node_modules/.astro/feed-images/', import.meta.url),
)
const FEED_IMAGES_URL_BASE = '/feed-images'

// https://astro.build/config
export default defineConfig({
  site: 'https://danny.is',
  prefetch: true,
  // HTML-aware whitespace compression (the pre-v7 default). Keeps a single
  // space between inline elements per HTML rules, matching what Prettier
  // assumes when it wraps prose in .astro files. The v7 default 'jsx' strips
  // tag-adjacent whitespace, which silently deletes those spaces.
  compressHTML: true,
  vite: {
    optimizeDeps: {
      exclude: ['@resvg/resvg-js'],
    },
  },
  image: {
    // Image optimisation via @napi-rs/image instead of Sharp. Our own image
    // code (mirrorImage, OG images, Mermaid feed images) still uses Sharp.
    service: napiImageService(),
    // Used for all Markdown images; not configurable per-image
    // Used for all `<Image />` and `<Picture />` components unless overridden with a prop
    layout: 'constrained',
    responsiveStyles: true,
    // Tweet avatars and media (see src/components/mdx/Tweet.astro). Authorising
    // the host lets Astro download and optimise them at build time, so nothing
    // in the output hotlinks X's CDN — and its content-addressed asset cache in
    // node_modules/.astro handles the caching for us.
    remotePatterns: [{ protocol: 'https', hostname: 'pbs.twimg.com' }],
  },
  experimental: {
    svgOptimizer: svgoOptimizer(),
    incrementalBuild: true,
    // Tells Markdown plugins which content collection a file belongs to
    // (`ctx.data.astro.collection`). satteriMermaid needs it to make RSS
    // images only for diagrams that can appear in a feed; turning it off
    // silently drops those images from feeds.
    collectionMetadata: true,
  },
  integrations: [
    expressiveCode({
      themes: [codeTheme],
      styleOverrides: {
        borderRadius: '0.2rem',
        frames: {
          frameBoxShadowCssValue: 'none',
        },
      },
    }),
    mdx({ gfm: true, smartypants: true }),
    sitemap({
      filter: page =>
        !page.startsWith('https://danny.is/scratchpad') &&
        !page.startsWith('https://danny.is/redirects.json') &&
        !page.startsWith('https://danny.is/atproto-state.json'),
    }),
    icon(),
    react(),
    pagefind(),
    cachedImages(MIRROR_CACHE_DIR, MIRROR_URL_BASE, 'mirrored-images'),
    cachedImages(FEED_IMAGES_DIR, FEED_IMAGES_URL_BASE, 'feed-images'),
  ],
  markdown: {
    // syntaxHighlight stays at the markdown level; the processor reads it from
    // there (Sätteri wires it into its own highlight HAST plugin, respecting
    // excludeLangs).
    syntaxHighlight: {
      type: 'shiki',
      excludeLangs: ['mermaid'],
    },
    // The full Sätteri plugin suite — every plugin lives in
    // src/lib/satteri-*.mjs with a unit suite in tests/unit. MDAST plugins run
    // first (array order), then MDAST→HAST conversion, then HAST plugins.
    // Expressive Code hooks in via its own Sätteri-aware HAST plugin, and the
    // built-in image-collection/heading-IDs passes run after ours.
    processor: satteri({
      mdastPlugins: [
        // Reading time first: it measures the document as parsed, before
        // satteriMdxImports queues its injected import statements.
        satteriReadingTime(),
        satteriFootnoteDetector(),
        satteriMdxImports({ componentNames: mdxComponentNames }),
        satteriMarkdownImages(),
        satteriMarkdownPreview(),
        satteriTreeBlock(),
      ],
      hastPlugins: [
        // Heading IDs must exist before the autolink plugin reads them. The
        // built-in heading-IDs pass runs AFTER user plugins (hardcoded), so we
        // register it here too — the officially supported idempotent pattern
        // (withastro/astro#17165); the trailing run respects our ids. MUST be
        // a factory: the plugin builds its slugger at construction, so a
        // shared instance would leak slug dedup across documents.
        () => satteriHeadingIdsPlugin(),
        satteriAutolinkHeadings(),
        satteriExternalLinks(),
        satteriLightbox(),
        satteriListDensity(),
        satteriMermaid({
          mermaidConfig,
          colorReplacements: mermaidColorReplacements,
          css: mermaidFontCss,
          feedImages: {
            dir: FEED_IMAGES_DIR,
            urlBase: FEED_IMAGES_URL_BASE,
            // The collections the RSS feeds draw from (src/pages/rss/_feed.ts)
            collections: ['articles', 'notes'],
          },
        }),
      ],
    }),
  },
  redirects,
})
