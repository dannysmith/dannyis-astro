import { describe, it, expect } from 'vitest'
import { mdxToJs, markdownToHtml } from 'satteri'
import {
  parseAlt,
  localImagePath,
  satteriMarkdownImages,
} from '../../src/lib/satteri-markdown-images.mjs'

/** Compile MDX with the plugin, returning the generated JS with whitespace collapsed. */
function compile(source: string): string {
  const { code } = mdxToJs(source, { mdastPlugins: [satteriMarkdownImages()] })
  return code.replace(/\s+/g, ' ')
}

/** The generated lookup for a variant, as it appears in compiled output. */
const lookup = (pattern: string, key = pattern) =>
  `import.meta.glob(${JSON.stringify(pattern)}, { eager: true, import: "default" })[${JSON.stringify(key)}]`

describe('parseAlt', () => {
  it('leaves alt text without options alone', () => {
    expect(parseAlt('A green cat')).toEqual({ alt: 'A green cat' })
    expect(parseAlt('framed')).toEqual({ alt: 'framed' })
  })

  it('takes options off the end, in any order and any case', () => {
    expect(parseAlt('A phone|300')).toEqual({ alt: 'A phone', width: 300 })
    expect(parseAlt('Home|framed|500')).toEqual({ alt: 'Home', framed: true, width: 500 })
    expect(parseAlt('Home | 500 | Framed ')).toEqual({ alt: 'Home', framed: true, width: 500 })
    expect(parseAlt('Sea|fullbleed')).toEqual({ alt: 'Sea', bleed: 'full' })
    expect(parseAlt('Sea|leftbleed')).toEqual({ alt: 'Sea', bleed: 'left' })
    expect(parseAlt('Sea|RightBleed')).toEqual({ alt: 'Sea', bleed: 'right' })
  })

  it('stops at the first segment that is not an option', () => {
    expect(parseAlt('Before | after comparison')).toEqual({ alt: 'Before | after comparison' })
    expect(parseAlt('A|framed|B|300')).toEqual({ alt: 'A|framed|B', width: 300 })
    expect(parseAlt('Size|300x200')).toEqual({ alt: 'Size|300x200' })
    expect(parseAlt('Count|0')).toEqual({ alt: 'Count|0' })
    expect(parseAlt('Odd|constructor')).toEqual({ alt: 'Odd|constructor' })
  })

  it('allows options with no alt text', () => {
    expect(parseAlt('|300')).toEqual({ alt: '', width: 300 })
  })
})

describe('localImagePath', () => {
  it('gives relative paths a ./ or ../ prefix, normalised and decoded', () => {
    expect(localImagePath('photo.png')).toBe('./photo.png')
    expect(localImagePath('./photo.png')).toBe('./photo.png')
    expect(localImagePath('../../assets/a.png')).toBe('../../assets/a.png')
    expect(localImagePath('./../assets/a.png')).toBe('../assets/a.png')
    expect(localImagePath('my%20photo.png')).toBe('./my photo.png')
    expect(localImagePath('50%.png')).toBe('./50%.png')
  })

  it('maps /src/assets, /assets and @assets to the project root', () => {
    expect(localImagePath('/src/assets/notes/a.png')).toBe('/src/assets/notes/a.png')
    expect(localImagePath('/assets/notes/a.png')).toBe('/src/assets/notes/a.png')
    expect(localImagePath('@assets/notes/a.png')).toBe('/src/assets/notes/a.png')
  })

  it('leaves remote URLs and public files to be hotlinked', () => {
    expect(localImagePath('https://example.com/a.png')).toBeUndefined()
    expect(localImagePath('//example.com/a.png')).toBeUndefined()
    expect(localImagePath('/uploads/a.png')).toBeUndefined()
  })
})

describe('satteriMarkdownImages', () => {
  describe('markdown images', () => {
    it('turns a lone local image into a BasicImage with an import and variant lookups', () => {
      const code = compile('![A cat](./cat.png)\n')
      expect(code).toContain('import __image0 from "./cat.png";')
      expect(code).toContain(
        `_jsx(BasicImage, { src: __image0, lightSrc: ${lookup('./cat.light.png')}, darkSrc: ${lookup('./cat.dark.png')}, alt: "A cat" })`,
      )
      expect(code).not.toContain('_components.p')
      expect(code).not.toContain('_components.img')
    })

    it('turns each image of an images-only paragraph into its own BasicImage', () => {
      const code = compile('<Grid>\n![One](./1.png)\n![Two](./2.png)\n</Grid>\n')
      expect(code.match(/_jsx\(BasicImage/g)).toHaveLength(2)
      expect(code).toContain('import __image0 from "./1.png"; import __image1 from "./2.png";')
      expect(code).not.toContain('_components.p')
    })

    it('imports an image used twice once', () => {
      const code = compile('![A](./a.png)\n\n![B](./a.png)\n')
      expect(code.match(/import __image/g)).toHaveLength(1)
      expect(code.match(/src: __image0/g)).toHaveLength(2)
    })

    it('turns alt options into props and removes them from the alt', () => {
      const code = compile('![The app|framed|300|leftbleed](./a.png)\n')
      expect(code).toMatch(/alt: "The app", width: 300, framed: true, bleed: "left" \}/)
    })

    it('renders the title as caption children, parsed as inline markdown', () => {
      const code = compile(
        '![A cat](./cat.png "The *green* cat (source: [Cat Art](https://cat.art)) \\"here\\"")\n',
      )
      expect(code).toContain(
        'children: [ "The ", _jsx(_components.em, { children: "green" }), " cat (source: ", _jsx(_components.a, { href: "https://cat.art", children: "Cat Art" }), ") “here”" ]',
      )
      expect(code).not.toContain('title')
    })

    it('passes remote and public images through as strings, with no lookups', () => {
      const code = compile('![A](https://example.com/a.png)\n\n![B](/uploads/b.png)\n')
      expect(code).toContain('_jsx(BasicImage, { src: "https://example.com/a.png", alt: "A" })')
      expect(code).toContain('_jsx(BasicImage, { src: "/uploads/b.png", alt: "B" })')
      expect(code).not.toContain('import __image')
    })

    it('looks up no variants for a path that is already a variant', () => {
      const code = compile('![Dark](../assets/a.dark.png)\n')
      expect(code).toContain('_jsx(BasicImage, { src: __image0, alt: "Dark" })')
    })

    it('escapes glob characters in the lookup pattern but not the key', () => {
      const code = compile('![A](<./shot [1] (a).png>)\n')
      expect(code).toContain('import __image0 from "./shot [1] (a).png";')
      expect(code).toContain(lookup('./shot \\[1\\] \\(a\\).dark.png', './shot [1] (a).dark.png'))
    })

    it('leaves inline and linked images to Astro', () => {
      const inline = compile('Some ![icon](./i.png) text.\n')
      expect(inline).toContain('_jsx(_components.img, { src: "./i.png", alt: "icon" })')
      const linked = compile('[![Tool](./t.png)](https://example.com)\n')
      expect(linked).toContain('_jsx(_components.img, { src: "./t.png", alt: "Tool" })')
      expect(inline + linked).not.toContain('BasicImage')
    })

    it('does nothing in plain markdown', () => {
      const { html } = markdownToHtml('![A cat|300](./cat.png "Caption")\n', {
        mdastPlugins: [satteriMarkdownImages()],
      })
      expect(html).toBe('<p><img src="./cat.png" alt="A cat|300" title="Caption"></p>\n')
    })
  })

  describe('hand-written BasicImage', () => {
    it('imports local path strings and looks up variants for src', () => {
      const code = compile('<BasicImage src="/assets/a.png" alt="A" framed />\n')
      expect(code).toContain('import __image0 from "/src/assets/a.png";')
      expect(code).toContain(
        `_jsx(BasicImage, { lightSrc: ${lookup('/src/assets/a.light.png')}, darkSrc: ${lookup('/src/assets/a.dark.png')}, src: __image0, alt: "A", framed: true })`,
      )
    })

    it('lets a spread override the variant lookups', () => {
      const code = compile('<BasicImage src="./a.png" alt="A" {...props} />\n')
      expect(code).toContain(
        `Object.assign({ lightSrc: ${lookup('./a.light.png')}, darkSrc: ${lookup('./a.dark.png')}, src: __image0, alt: "A" }, props)`,
      )
    })

    it('keeps a variant that was given, importing it if it is a path', () => {
      const code = compile('<BasicImage src="/src/assets/a.png" darkSrc="./b.png" alt="A" />\n')
      expect(code).toContain('import __image1 from "./b.png";')
      expect(code).toContain('darkSrc: __image1')
      expect(code).toContain(`lightSrc: ${lookup('/src/assets/a.light.png')}`)
      expect(code.match(/darkSrc/g)).toHaveLength(1)
    })

    it('keeps its children', () => {
      const code = compile('<BasicImage src="./a.png" alt="A">A *caption*</BasicImage>\n')
      expect(code).toContain('children: ["A ", _jsx(_components.em, { children: "caption" })]')
    })

    it('leaves imported, remote and public sources alone', () => {
      const source =
        'import a from "./a.png"\n\n<BasicImage src={a} alt="A" />\n<BasicImage src="https://example.com/b.png" alt="B" />\n<BasicImage src="/uploads/c.png" alt="C" />\n'
      const code = compile(source)
      expect(code).toContain('_jsx(BasicImage, { src: a, alt: "A" })')
      expect(code).toContain('_jsx(BasicImage, { src: "https://example.com/b.png", alt: "B" })')
      expect(code).toContain('_jsx(BasicImage, { src: "/uploads/c.png", alt: "C" })')
      expect(code).not.toContain('__image')
    })
  })
})
