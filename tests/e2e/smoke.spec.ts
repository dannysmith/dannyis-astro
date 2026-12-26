import { test, expect } from '@playwright/test'

// A feed's first request on a cold dev server renders every post, fetching any
// uncached link previews and Mermaid images, which can take well over the
// default 30s in CI. Feed tests check the HTTP response, so they use the
// request API with this longer timeout rather than a page navigation.
const FEED_TIMEOUT = 120_000

// Tests that only check server-rendered HTML don't wait for the `load` event,
// which also waits on third-party images and iframes (YouTube, link preview
// images). A slow or down external host shouldn't fail a page render test.
const HTML_READY = { waitUntil: 'domcontentloaded' } as const

test.describe('Critical Path Tests', () => {
  test('homepage loads successfully', async ({ page }) => {
    const response = await page.goto('/', HTML_READY)
    expect(response?.status()).toBeLessThan(400)
    await expect(page).toHaveTitle(/Danny Smith/)
  })

  test('writing page loads and has articles', async ({ page }) => {
    await page.goto('/writing', HTML_READY)

    // Verify writing page has article listings
    const articles = page.locator('section li')
    expect(await articles.count()).toBeGreaterThan(0)

    // Check page has the expected structure
    await expect(page.locator('main h1')).toHaveText('Writing')
  })

  test.describe('with JavaScript disabled', () => {
    test.use({ javaScriptEnabled: false })

    test('writing calendar opens a day of posts', async ({ page }) => {
      await page.goto('/writing/calendar')
      await expect(page.locator('main h1')).toHaveText('Writing')

      const popover = page.locator('.calendar-year .popover').first()
      await expect(popover).toBeHidden()
      await page.locator('.calendar-year .mark').first().click()
      await expect(popover).toBeVisible()
      await expect(popover.locator('a').first()).toHaveAttribute('href', /^\/(writing|notes)\//)
    })
  })

  test('RSS feed returns valid XML', async ({ request }) => {
    test.setTimeout(FEED_TIMEOUT)
    const response = await request.get('/rss.xml', { timeout: FEED_TIMEOUT })

    expect(response.status()).toBe(200)
    const contentType = response.headers()['content-type']
    expect(contentType).toMatch(/xml|rss/)

    const content = await response.text()
    expect(content).toContain('<?xml')
    expect(content).toContain('<rss')
    expect(content).toContain('</rss>')
  })

  test('404 page works correctly', async ({ page }) => {
    const response = await page.goto('/this-does-not-exist', HTML_READY)
    expect(response?.status()).toBe(404)

    const pageContent = await page.textContent('body')
    expect(pageContent).toMatch(/404|not found/i)
  })

  test('styleguide page loads successfully', async ({ page }) => {
    const response = await page.goto('/styleguide/', HTML_READY)
    expect(response?.status()).toBe(200)
  })

  test('using hub and sub-pages load', async ({ page }) => {
    for (const path of [
      '/using/',
      '/using/bag/',
      '/using/office/',
      '/using/software/',
      '/using/outdoors/',
    ]) {
      const response = await page.goto(path, HTML_READY)
      expect(response?.status(), path).toBe(200)
      await expect(page.locator('main h1')).toBeVisible()
    }
  })
})

test.describe('Generated Files', () => {
  test('llms.txt has expected sections', async ({ page }) => {
    const response = await page.goto('/llms.txt')
    expect(response?.status()).toBe(200)

    const content = await response?.text()
    expect(content).toContain('# Danny Smith')
    expect(content).toContain('## Articles')
    expect(content).toContain('## Notes')
    expect(content).toContain('## Other Pages')
    expect(content).toContain('## External')
  })

  test('site.webmanifest returns valid JSON', async ({ page }) => {
    const response = await page.goto('/site.webmanifest')
    expect(response?.status()).toBe(200)

    const contentType = response?.headers()['content-type']
    expect(contentType).toContain('application/manifest+json')

    const content = await response?.text()
    const manifest = JSON.parse(content || '{}')
    expect(manifest.name).toBe('Danny Smith')
    expect(manifest.short_name).toBe('danny.is')
    expect(manifest.icons).toBeInstanceOf(Array)
    expect(manifest.icons.length).toBeGreaterThan(0)
  })

  test('humans.txt contains author info', async ({ page }) => {
    const response = await page.goto('/humans.txt')
    expect(response?.status()).toBe(200)

    const content = await response?.text()
    expect(content).toContain('Danny Smith')
    expect(content).toContain('London')
    expect(content).toContain('https://danny.is')
  })
})

// The lightbox is a native <dialog> opened by a button, so it needs no script.
test.describe('Lightbox', () => {
  test.use({ javaScriptEnabled: false })

  for (const [kind, path] of [
    ['BasicImage', '/writing/article-styleguide/'],
    ['plain markdown', '/writing/website-redesign-vi/'],
  ]) {
    test(`${kind} images open and close from the keyboard and by clicking`, async ({ page }) => {
      await page.goto(path)
      const trigger = page.locator('.lightbox-trigger').first()
      const lightbox = page.locator('.lightbox[open]')

      await trigger.focus()
      await page.keyboard.press('Enter')
      await expect(lightbox.locator('img').filter({ visible: true })).toBeVisible()
      await page.keyboard.press('Escape')
      await expect(lightbox).toHaveCount(0)
      await expect(trigger).toBeFocused()

      await trigger.click()
      await lightbox.getByRole('button', { name: 'Close' }).click()
      await expect(lightbox).toHaveCount(0)

      await trigger.click()
      await expect(lightbox).toBeVisible()
      await page.mouse.click(5, 5)
      await expect(lightbox).toHaveCount(0)
    })
  }

  test('linked images have no lightbox', async ({ page }) => {
    await page.goto('/writing/article-styleguide/')
    await expect(page.locator('a .lightbox-trigger')).toHaveCount(0)
  })
})

// The menu is a native popover, so it should work with no script at all.
test.describe('Main menu', () => {
  test.use({ javaScriptEnabled: false })

  test('opens, marks the current section and closes on Escape', async ({ page }) => {
    await page.goto('/writing/article-styleguide/')
    const menu = page.locator('#main-navigation')

    await expect(menu).toBeHidden()
    await page.getByRole('button', { name: 'Menu' }).click()
    await expect(menu).toBeVisible()
    await expect(menu.getByRole('link', { name: 'Writing' })).toHaveAttribute(
      'aria-current',
      'true',
    )

    await page.keyboard.press('Escape')
    await expect(menu).toBeHidden()
  })

  test('search on a phone opens the command palette in place of the menu', async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 })
    await page.goto('/')
    const menu = page.locator('#main-navigation')

    await page.getByRole('button', { name: 'Menu' }).click()
    await menu.getByRole('button', { name: 'Search' }).click()
    await expect(page.locator('#command-palette')).toBeVisible()
    await expect(menu).toBeHidden()
  })
})

test.describe('Content Filtering Tests', () => {
  test('styleguide article renders individually', async ({ page }) => {
    const response = await page.goto('/writing/article-styleguide/', HTML_READY)
    expect(response?.status()).toBe(200)
    await expect(page.locator('h1').first()).toBeVisible()
  })

  test('styleguide note renders individually', async ({ page }) => {
    const response = await page.goto('/notes/note-styleguide/', HTML_READY)
    expect(response?.status()).toBe(200)
    await expect(page.locator('main h1')).toBeVisible()
  })

  test('writing page excludes styleguide even in development', async ({ page }) => {
    await page.goto('/writing', HTML_READY)

    // Even in development, styleguide content is excluded from listings
    // Just verify there are articles shown
    const articles = page.locator('main li')
    expect(await articles.count()).toBeGreaterThan(0)

    // Check that styleguide content is NOT in the listing
    const pageContent = await page.textContent('main')
    expect(pageContent).not.toMatch(/Article Styleguide/i) // Should be excluded
  })

  test('notes page shows content in development', async ({ page }) => {
    await page.goto('/notes', HTML_READY)

    // Verify there are notes shown
    const notes = page.locator('article')
    expect(await notes.count()).toBeGreaterThan(0)
  })

  test('RSS feeds include content in development', async ({ request }) => {
    test.setTimeout(FEED_TIMEOUT)
    const response = await request.get('/rss.xml', { timeout: FEED_TIMEOUT })
    const content = await response.text()

    // Should contain items
    expect(content).toContain('<item>')

    // Mermaid diagrams in posts arrive as images. satteriMermaid only makes
    // them when Astro tells it a file's collection, which needs
    // `experimental.collectionMetadata`: this fails if that stops working.
    expect(content).toMatch(/feed-images\/mermaid-[0-9a-f]{16}\.webp/)

    // Basic XML structure
    expect(content).toContain('<?xml')
    expect(content).toContain('<rss')
  })
})
