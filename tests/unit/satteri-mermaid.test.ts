import { mkdtempSync, readFileSync, readdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import sharp from 'sharp'
import { describe, it, expect } from 'vitest'
import { markdownToHtml, mdxToJs } from 'satteri'
import { satteriMermaid } from '../../src/lib/satteri-mermaid.mjs'
import {
  mermaidConfig,
  mermaidColorReplacements,
  mermaidFontCss,
} from '../../src/config/mermaid.js'
import { astroData } from './satteri-helpers'

const DIAGRAM = '```mermaid\ngraph TD;\n  A-->B;\n  A-->C;\n```\n'

const pluginOptions = {
  mermaidConfig,
  colorReplacements: mermaidColorReplacements,
  css: mermaidFontCss,
}

/**
 * Render through the real pipeline with the production options. Rendering
 * spins up a headless browser via mermaid-isomorphic, so these tests are
 * slower than the other plugin suites.
 */
async function render(source: string): Promise<string> {
  const result = await markdownToHtml(source, {
    hastPlugins: [satteriMermaid(pluginOptions)],
  })
  return result.html
}

/** Render with feed images on (saved to a fresh temp dir), as `data` describes. */
async function renderWithFeedImages(data: ReturnType<typeof astroData>) {
  const dir = mkdtempSync(path.join(tmpdir(), 'feed-images-'))
  const feedImages = { dir, urlBase: '/feed-images', collections: ['articles', 'notes'] }
  const { html } = await markdownToHtml(DIAGRAM, {
    hastPlugins: [satteriMermaid({ ...pluginOptions, feedImages })],
    data,
  })
  return { dir, html }
}

describe('satteriMermaid', () => {
  it('has a _mermaid.css definition for every replacement variable', () => {
    const css = readFileSync(new URL('../../src/styles/_mermaid.css', import.meta.url), 'utf8')
    for (const [, replacement] of mermaidColorReplacements) {
      const [, name] = replacement.match(/^var\((--mermaid-[a-z-]+),/)!
      expect(css, `${name} is missing from _mermaid.css`).toContain(`${name}:`)
    }
  })

  it('renders a mermaid fence to inline SVG at build time', { timeout: 30_000 }, async () => {
    const html = await render(DIAGRAM)
    expect(html).toContain('<svg')
    expect(html).not.toContain('<pre')
    // The site's CSS hooks onto the default mermaid id prefix.
    expect(html).toMatch(/<svg[^>]*id="mermaid-/)
  })

  it(
    'preserves SVG presentation attributes verbatim (raw splice)',
    { timeout: 30_000 },
    async () => {
      const html = await render(DIAGRAM)
      // The flowchart has arrowheads: marker-end must survive as a real SVG
      // attribute, not a camelCased hast round-trip casualty.
      expect(html).toContain('marker-end=')
      expect(html).not.toContain('markerEnd')
    },
  )

  it(
    'rewrites baked sentinel colors to --mermaid-* CSS variables',
    { timeout: 30_000 },
    async () => {
      const html = await render(DIAGRAM)
      expect(html).toContain('var(--mermaid-')
      // Every sentinel must be gone from the SVG — except as a var() fallback.
      // The fallback may itself contain one paren pair (e.g. an rgba() value).
      const withoutVars = html.replace(/var\(--mermaid-(?:[^()]|\([^()]*\))*\)/g, '')
      for (const [sentinel] of mermaidColorReplacements) {
        expect(withoutVars).not.toContain(sentinel)
      }
    },
  )

  it('renders labels in the site UI font, not arial', { timeout: 30_000 }, async () => {
    const html = await render(DIAGRAM)
    expect(html).toContain('Figtree')
    expect(html).not.toMatch(/font-family:\s*arial/i)
  })

  it('leaves other code fences alone', { timeout: 30_000 }, async () => {
    const html = await render('```js\nconst a = 1;\n```\n')
    expect(html).toContain('<pre')
    expect(html).not.toContain('<svg')
  })

  it(
    'compiles to a Fragment with set:html in MDX (raw nodes would escape)',
    { timeout: 30_000 },
    async () => {
      const result = await mdxToJs(DIAGRAM, {
        hastPlugins: [satteriMermaid({ mermaidConfig })],
        data: astroData(),
      })
      expect(result.code).toContain('"set:html"')
      expect(result.code).toContain('marker-end=')
      expect(result.code).not.toContain('<pre')
    },
  )

  it(
    'saves an RSS-only image and points the SVG at it for a feed entry',
    { timeout: 30_000 },
    async () => {
      const { dir, html } = await renderWithFeedImages(astroData({}, 'notes'))
      const [file] = readdirSync(dir)
      expect(file).toMatch(/^mermaid-[0-9a-f]{16}\.webp$/)
      expect(html).toContain(`data-feed-image="/feed-images/${file}"`)
      expect(html).toMatch(/data-feed-image-width="\d+"/)
      // Opaque (flattened onto white), so it reads on a dark reader theme.
      expect((await sharp(path.join(dir, file)).stats()).isOpaque).toBe(true)
    },
  )

  it('adds no feed image without feedImages', { timeout: 30_000 }, async () => {
    expect(await render(DIAGRAM)).not.toContain('data-feed-image')
  })

  // Only entries that can reach a feed get an image; the rest skip the screenshot.
  for (const [label, data] of [
    ['outside any collection (a page)', astroData()],
    ['in a collection no feed draws from', astroData({}, 'projects')],
    ['a styleguide entry', astroData({ styleguide: true }, 'notes')],
  ] as const) {
    it(`adds no feed image for Markdown ${label}`, { timeout: 30_000 }, async () => {
      const { dir, html } = await renderWithFeedImages(data)
      expect(readdirSync(dir)).toEqual([])
      expect(html).not.toContain('data-feed-image')
    })
  }

  it('fails the build on an invalid diagram', { timeout: 30_000 }, async () => {
    await expect(render('```mermaid\nnot a valid diagram %%%{\n```\n')).rejects.toThrow(
      /Mermaid rendering failed/,
    )
  })
})
