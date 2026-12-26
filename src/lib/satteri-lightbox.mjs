/**
 * Sätteri HAST plugin: plain markdown images open in a lightbox.
 *
 * Every image in `.md`, and any in `.mdx` that satteriMarkdownImages leaves as
 * a plain `<img>` (one in a line of text), is wrapped in a button that opens a
 * `<dialog>` holding a second copy. It's the same markup BasicImage renders
 * for its own images, styled by `src/styles/_lightbox.css`.
 *
 * The dialogs go at the end of the document because a `<dialog>` can't sit in
 * a paragraph: the HTML parser would close the `<p>` early.
 *
 * Images inside a link or another control are left alone, as are images
 * written as HTML or JSX tags.
 */
import { posix } from 'node:path'
import { defineHastPlugin } from 'satteri'

/** Elements whose click already means something, as HTML or as MDX components. */
const INTERACTIVE = new Set(['a', 'SmartLink', 'button', 'summary', 'label'])

function isInteractive(node, ctx) {
  for (let parent = ctx.parent(node); parent; parent = ctx.parent(parent)) {
    if (INTERACTIVE.has(parent.tagName ?? parent.name)) return true
  }
  return false
}

const element = (tagName, properties, children = []) => ({
  type: 'element',
  tagName,
  properties,
  children,
})

export function satteriLightbox() {
  return () => {
    const dialogs = []

    return defineHastPlugin({
      name: 'satteri-lightbox',
      element: {
        filter: ['img'],
        visit(node, ctx) {
          if (isInteractive(node, ctx)) return

          // Several posts can render on one page (e.g. /notes), so ids carry
          // the file's name.
          const file = ctx.fileURL ? posix.parse(ctx.fileURL.pathname).name : 'document'
          const id = `lightbox-${file}-${dialogs.length + 1}`
          const { alt } = node.properties

          dialogs.push(
            element(
              'dialog',
              {
                id,
                className: ['lightbox', 'no-print'],
                closedby: 'any',
                'aria-label': 'Enlarged image',
                'data-pagefind-ignore': '',
              },
              [
                element('button', {
                  type: 'button',
                  className: ['lightbox-close'],
                  commandfor: id,
                  command: 'close',
                  'aria-label': 'Close',
                }),
                element('img', { ...node.properties, loading: 'lazy' }),
              ],
            ),
          )
          ctx.wrapNode(
            node,
            element('button', {
              type: 'button',
              className: ['lightbox-trigger'],
              commandfor: id,
              command: 'show-modal',
              'aria-label': alt ? `Enlarge image: ${alt}` : 'Enlarge image',
            }),
          )
        },
      },
      after(root, ctx) {
        if (dialogs.length) ctx.appendChild(root, dialogs)
      },
    })
  }
}
