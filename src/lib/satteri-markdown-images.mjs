/**
 * Sätteri MDAST plugin: images in MDX become `<BasicImage>`.
 *
 * 1. **Markdown images.** A paragraph holding nothing but images (one, or
 *    several on consecutive lines, as in a `<Grid>`) becomes one `<BasicImage>`
 *    per image:
 *
 *        ![Alt text|framed|300](./photo.png "A caption, with *markdown*")
 *
 *    - Display options at the end of the alt become props (see `parseAlt`).
 *    - The title becomes the caption: parsed as inline markdown and passed as
 *      children, so links and emphasis render in the `<figcaption>`.
 *
 *    An image in a line of text or inside a link is left alone, and Astro
 *    renders it as a plain optimised `<img>`.
 *
 * 2. **Hand-written `<BasicImage>`.** A local path string in `src`, `darkSrc`
 *    or `lightSrc` is swapped for an import, so `src="/src/assets/…"` works
 *    without BasicImage having to find the file itself.
 *
 * Local paths (relative, `/src/assets/…`, `/assets/…` or `@assets/…`) are imported, so a
 * path that doesn't exist fails the build. Remote URLs and other root paths
 * (files in `public/`) stay strings, which BasicImage hotlinks.
 *
 * **Light and dark variants.** For a local `src`, a `.light` or `.dark` file
 * beside it is passed as `lightSrc` / `darkSrc`. Each is an eager
 * `import.meta.glob` of that one exact path, written into the attribute: it
 * gives the image if the file exists and `undefined` if not. Vite watches the
 * pattern, so adding or removing a variant later re-renders the post, with no
 * dev server restart. A path that already names a `.light`/`.dark` file gets
 * no lookup, so writing one shows exactly that file in both themes.
 *
 * MDX only: plain `.md` is left to Astro.
 */
import { posix } from 'node:path'
import { defineMdastPlugin, markdownToMdast } from 'satteri'

/** Props on BasicImage that take an image. */
const SOURCE_PROPS = ['src', 'darkSrc', 'lightSrc']

/** A file that's already a theme variant: `photo.dark.png`. */
const VARIANT = /\.(?:light|dark)\.[^./]+$/i

const BLEEDS = { fullbleed: 'full', leftbleed: 'left', rightbleed: 'right' }

/**
 * Characters a glob pattern treats as special. Escaped in the variant lookup,
 * so a filename like `photo (1).png` is matched literally.
 */
const GLOB_SYMBOLS = /[()[\]{}*?|!+@\\]/g

/**
 * Captions are parsed with the same features as the post itself (see
 * `markdown` and the mdx integration in astro.config.mjs).
 */
const CAPTION_OPTIONS = { features: { gfm: true, smartPunctuation: true }, position: false }

/**
 * Split display options off the end of an image's alt text, as Obsidian does
 * for width: `Alt text|framed|300`. Segments after `|` are taken off the end
 * while each is an option (trimmed, any case); the first that isn't stops it,
 * and it and everything before it stay as alt text. So `Before | after` is
 * left alone. Options:
 *
 * - a whole number: `width`
 * - `framed`
 * - `fullbleed`, `leftbleed`, `rightbleed`: `bleed`
 *
 * @param {string} text
 * @returns {{ alt: string, width?: number, framed?: true, bleed?: 'full' | 'left' | 'right' }}
 */
export function parseAlt(text) {
  const segments = text.split('|')
  const options = {}
  while (segments.length > 1) {
    const option = segments.at(-1).trim().toLowerCase()
    if (/^[1-9]\d*$/.test(option)) options.width = Number(option)
    else if (option === 'framed') options.framed = true
    else if (Object.hasOwn(BLEEDS, option)) options.bleed = BLEEDS[option]
    else break
    segments.pop()
  }
  return { alt: segments.join('|').trim(), ...options }
}

/**
 * The import path for a local image, or `undefined` for a URL to hotlink: a
 * remote image, or a file in `public/` such as `/uploads/…`. Relative paths
 * start with `./` or `../`, as `import.meta.glob` keys do.
 *
 * @param {string} url  As written in the markdown or the `src` prop.
 * @returns {string | undefined}
 */
export function localImagePath(url) {
  const path = url.replace(/^[@/]assets\//, '/src/assets/')
  if (path.startsWith('/src/assets/')) return posix.normalize(decodePath(path))
  if (path.startsWith('/') || URL.canParse(path)) return undefined
  const relative = posix.normalize(decodePath(path))
  return relative.startsWith('../') ? relative : `./${relative}`
}

/** `my%20photo.png` → `my photo.png`. A `%` that isn't an escape (`50%.png`) is kept. */
function decodePath(path) {
  try {
    return decodeURI(path)
  } catch {
    return path
  }
}

/** A JSX expression giving the `theme` variant of `path`, or `undefined` if there's no such file. */
function variantLookup(path, theme) {
  const variant = path.replace(/(\.[^./]+)$/, `.${theme}$1`)
  const pattern = JSON.stringify(variant.replace(GLOB_SYMBOLS, '\\$&'))
  return `import.meta.glob(${pattern}, { eager: true, import: 'default' })[${JSON.stringify(variant)}]`
}

/** The inline nodes of a markdown title, for use as a caption. */
function captionNodes(title) {
  const [first] = markdownToMdast(title, CAPTION_OPTIONS).children
  return first?.type === 'paragraph' ? first.children : [{ type: 'text', value: title }]
}

const attribute = (name, value) => ({ type: 'mdxJsxAttribute', name, value })

const expression = (name, value) =>
  attribute(name, { type: 'mdxJsxAttributeValueExpression', value })

/** True for whitespace between images on consecutive lines. */
const isBlank = node => node.type === 'text' && !node.value.trim()

export function satteriMarkdownImages() {
  return () => {
    /** Image import path → the name it's imported as. */
    const imports = new Map()

    function importName(path) {
      if (!imports.has(path)) imports.set(path, `__image${imports.size}`)
      return imports.get(path)
    }

    /** An image prop: an imported local image, or the URL as a string. */
    function sourceAttribute(name, url) {
      const path = localImagePath(url)
      return path ? expression(name, importName(path)) : attribute(name, url)
    }

    /** `lightSrc` / `darkSrc` lookups for a local `src`, skipping any in `given`. */
    function variantAttributes(src, given = []) {
      const path = localImagePath(src)
      if (!path || VARIANT.test(path)) return []
      return ['lightSrc', 'darkSrc']
        .filter(name => !given.includes(name))
        .map(name => expression(name, variantLookup(path, name.replace('Src', ''))))
    }

    /** The `<BasicImage>` for a markdown image. */
    function basicImage(image) {
      const { alt, width, framed, bleed } = parseAlt(image.alt ?? '')
      const attributes = [
        sourceAttribute('src', image.url),
        ...variantAttributes(image.url),
        attribute('alt', alt),
      ]
      if (width) attributes.push(expression('width', String(width)))
      if (framed) attributes.push(attribute('framed', null))
      if (bleed) attributes.push(attribute('bleed', bleed))
      return {
        type: 'mdxJsxFlowElement',
        name: 'BasicImage',
        attributes,
        children: image.title ? captionNodes(image.title) : [],
      }
    }

    /** Swap local path strings on a hand-written `<BasicImage>` for imports. */
    function rewriteComponent(node, ctx) {
      if (node.name !== 'BasicImage') return
      const isPath = a =>
        a.type === 'mdxJsxAttribute' &&
        SOURCE_PROPS.includes(a.name) &&
        typeof a.value === 'string' &&
        localImagePath(a.value)
      if (!node.attributes.some(isPath)) return

      const given = node.attributes.map(a => a.name)
      const src = node.attributes.find(a => a.type === 'mdxJsxAttribute' && a.name === 'src')
      // Attributes can't be set in place, so the element is replaced. The
      // lookups go first, so a variant given in a spread (`{...props}`) wins.
      ctx.replaceNode(node, {
        type: node.type,
        name: node.name,
        attributes: [
          ...(typeof src?.value === 'string' ? variantAttributes(src.value, given) : []),
          ...node.attributes.map(a => (isPath(a) ? sourceAttribute(a.name, a.value) : a)),
        ],
        children: node.children,
      })
    }

    return defineMdastPlugin({
      name: 'satteri-markdown-images',
      paragraph(node, ctx) {
        if (ctx.sourceFormat !== 'mdx') return
        const content = node.children.filter(child => !isBlank(child))
        if (content.length && content.every(child => child.type === 'image')) {
          ctx.replaceNode(node, content.map(basicImage))
        }
      },
      mdxJsxFlowElement: rewriteComponent,
      mdxJsxTextElement: rewriteComponent,
      after(root, ctx) {
        if (!imports.size) return
        const statements = [...imports].map(
          ([path, name]) => `import ${name} from ${JSON.stringify(path)};`,
        )
        ctx.prependChild(root, { type: 'mdxjsEsm', value: statements.join('\n') })
      },
    })
  }
}
