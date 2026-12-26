import { describe, it, expect } from 'vitest'
import { markdownToHtml } from 'satteri'
import { satteriLightbox } from '../../src/lib/satteri-lightbox.mjs'

/** Render markdown through the real pipeline with the plugin registered. */
async function render(source: string, fileURL?: URL): Promise<string> {
  const result = await markdownToHtml(source, { hastPlugins: [satteriLightbox()], fileURL })
  return result.html
}

describe('satteriLightbox', () => {
  it('wraps an image in a button and puts its dialog after the paragraph', async () => {
    const html = await render(
      '![A cat](/cat.png)\n',
      new URL('file:///src/content/notes/my-cat.md'),
    )
    expect(html).toMatch(
      /<p><button [^>]*commandfor="lightbox-notes\/my-cat\.md-1" command="show-modal" aria-label="Enlarge image: A cat"><img src="\/cat\.png" alt="A cat"><\/button><\/p>/,
    )
    expect(html).toMatch(
      /<\/p>\s*<dialog id="lightbox-notes\/my-cat\.md-1"[^>]* closedby="any"[^>]*>.*<img src="\/cat\.png" alt="A cat" loading="lazy"><\/dialog>\s*$/s,
    )
  })

  it('gives each image its own dialog', async () => {
    const html = await render('![A](/a.png)\n![B](/b.png)\n\nText ![C](/c.png)\n')
    const targets = [...html.matchAll(/commandfor="([^"]+)" command="show-modal"/g)].map(m => m[1])
    const ids = [...html.matchAll(/<dialog id="([^"]+)"/g)].map(m => m[1])
    expect(targets).toHaveLength(3)
    expect(new Set(targets).size).toBe(3)
    expect(ids).toEqual(targets)
  })

  it('gives files with the same name in different folders different ids', async () => {
    const ids = await Promise.all(
      ['a', 'b'].map(async folder => {
        const html = await render(
          '![A](/a.png)\n',
          new URL(`file:///src/content/notes/${folder}/index.md`),
        )
        return html.match(/<dialog id="([^"]+)"/)?.[1]
      }),
    )
    expect(ids).toEqual(['lightbox-notes/a/index.md-1', 'lightbox-notes/b/index.md-1'])
  })

  it('labels the button when the image has no alt text', async () => {
    expect(await render('![](/a.png)\n')).toContain('aria-label="Enlarge image"')
  })

  it('leaves linked images alone', async () => {
    const html = await render('[![A](/a.png)](https://example.com) and [**![B](/b.png)**](/b)\n')
    expect(html).not.toContain('<button')
    expect(html).not.toContain('<dialog')
  })

  it('numbers each document separately', async () => {
    const plugin = satteriLightbox()
    const options = { hastPlugins: [plugin] }
    await markdownToHtml('![A](/a.png)\n', options)
    const { html } = await markdownToHtml('![B](/b.png)\n', options)
    expect(html).toContain('id="lightbox-document-1"')
    expect(html).not.toContain('/a.png')
  })
})
