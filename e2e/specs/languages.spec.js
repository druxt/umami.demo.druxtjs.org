const { test, expect } = require('@playwright/test')
const { openEdit, visit } = require('./helpers')

// A Spanish page is Spanish all the way down: Drupal's content, the views
// (which the JSON:API index does not list, so their URLs once lost the
// language prefix), the menus, and the frontend's own words.
test.describe('languages', () => {
  test('the Spanish home lists collections and menus in Spanish', async ({
    page,
  }) => {
    await visit(page, '/es/node')
    await expect(
      page.locator('.collections h2', { hasText: 'Colecciones' }),
    ).toBeVisible()
    await expect(
      page.locator('a', { hasText: 'Sin alcohol' }).first(),
    ).toBeVisible()
    await expect(page.locator('a', { hasText: 'Alcohol free' })).toHaveCount(0)
    const footer = page.locator('.site-footer')
    await expect(footer).toContainText('Recetas')
    await expect(footer).not.toContainText('Recipes')
  })

  test('a Spanish card names its category in Spanish', async ({ page }) => {
    await visit(page, '/es/recipes')
    const kickers = page.locator('.recipe-card__kicker')
    await expect(kickers.first()).toBeVisible()
    const names = await kickers.allInnerTexts()
    expect(names.map((n) => n.toLowerCase())).toContain('postres')
    expect(names.map((n) => n.toLowerCase())).not.toContain('desserts')
  })

  test('the Spanish home banner speaks Spanish', async ({ page }) => {
    await visit(page, '/es/node')
    // The recipe of the week is the carousel's second slide, after Umami Go.
    const banner = page.locator('.carousel__slide').nth(1)
    await expect(banner.locator('.banner__kicker')).toHaveText(
      'Receta de la semana',
    )
    // The button carries the banner's title, so its text names where it goes.
    const title = (await banner.locator('.banner__title').textContent()).trim()
    await expect(banner.locator('a.btn')).toContainText(title)
  })

  test('switching to Spanish in the browser fetches Spanish views', async ({
    page,
  }) => {
    // A client-side fetch has no server base URL: the view's request must
    // still carry the language prefix as an absolute path.
    await visit(page, '/en')
    // The switch is in the masthead from md up and in the drawer on a phone.
    const masthead = page.locator('.masthead__lang a', { hasText: 'ES' })
    if (await masthead.first().isVisible()) {
      await masthead.first().click()
    } else {
      await page.click('button[aria-label="Open menu"]')
      await page.locator('.drawer__lang-btn', { hasText: 'ES' }).click()
    }
    await page.waitForURL(/\/es/)
    // The views refetch after the switch; give the collections their time.
    await expect(
      page.locator('a', { hasText: 'Sin alcohol' }).first(),
    ).toBeVisible({ timeout: 15000 })
    // The banner's block content follows its translation too.
    await expect(
      page.locator('.carousel__slide').nth(1).locator('.banner__title'),
    ).toHaveText('Pasta vegetariana horneada súper fácil')
  })

  test('the language switch on a recipe leads to its translation', async ({
    page,
  }) => {
    // Each translation has an alias of its own: a prefix swap on the
    // English alias is a path Drupal cannot resolve.
    await visit(page, '/en/recipes/gluten-free-pizza')
    const masthead = page.locator('.masthead__lang a', { hasText: 'ES' })
    let link = masthead.first()
    if (!(await link.isVisible())) {
      await page.click('button[aria-label="Open menu"]')
      link = page.locator('.drawer__lang-btn', { hasText: 'ES' })
    }
    await expect(link).toHaveAttribute('href', '/es/recipes/pizza-sin-gluten')
    await link.click()
    await page.waitForURL(/\/es\/recipes\/pizza-sin-gluten$/)
    await expect(page.locator('h1').first()).toContainText('Pizza sin gluten')
    await expect(page.locator('h1', { hasText: '404' })).toHaveCount(0)
  })

  test('the English home stays English', async ({ page }) => {
    await visit(page, '/en')
    await expect(
      page.locator('a', { hasText: 'Alcohol free' }).first(),
    ).toBeVisible()
    await expect(page.locator('.site-footer')).toContainText('Recipes')
  })
})

// The switch shows each language with a flag, and the flag follows the
// visitor: the browser's own language list names the country.
test.describe('language switch', () => {
  test('a tablet changes language without opening the menu', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 820, height: 1180 },
      hasTouch: true,
    })
    const page = await context.newPage()
    await visit(page, '/en')
    const spanish = page.locator('.masthead__lang a[hreflang="es"]')
    await expect(spanish).toBeVisible()
    await expect(spanish).toHaveAccessibleName('Español')
    await spanish.click()
    await page.waitForURL(/\/es/)
    await context.close()
  })

  for (const [locale, timezoneId, path, lang, region] of [
    ['en-AU', 'UTC', '/en', 'en', 'AU'],
    ['en-GB', 'UTC', '/en', 'en', 'GB'],
    ['en-US', 'UTC', '/en', 'en', 'US'],
    ['es-MX', 'UTC', '/es', 'es', 'MX'],
    ['en', 'UTC', '/en', 'en', 'GB'],
    // Chrome in Australia commonly reports en-US: the clock says where.
    ['en-US', 'Australia/Sydney', '/en', 'en', 'AU'],
  ]) {
    test(`a browser in ${locale} at ${timezoneId} sees the ${region} flag`, async ({
      browser,
    }) => {
      const context = await browser.newContext({
        locale,
        timezoneId,
        viewport: { width: 1280, height: 800 },
      })
      const page = await context.newPage()
      await visit(page, path)
      await expect(
        page.locator(`.masthead__lang a[hreflang="${lang}"]`),
      ).toHaveAttribute('data-region', region)
      await context.close()
    })
  }
})

// Changing language keeps the reader where they were: the page never shows
// empty on the way, and the scroll position stays.
test.describe('switching in place', () => {
  test('a recipe changes language without blanking or jumping', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    })
    const page = await context.newPage()
    await visit(page, '/en/recipes/crema-catalana')
    await page.evaluate(() =>
      window.scrollTo(0, document.documentElement.scrollHeight / 3),
    )
    await page.waitForTimeout(300)
    const before = await page.evaluate(() => window.scrollY)
    expect(before).toBeGreaterThan(200)

    // Every frame from the click until the Spanish page is in: is the
    // recipe's title on screen? The probe runs until the test stops it.
    await page.evaluate(() => {
      window.__frames = []
      window.__stop = false
      const probe = () => {
        const h1 = document.querySelector('h1')
        window.__frames.push(!!(h1 && h1.innerText.trim()))
        if (!window.__stop) requestAnimationFrame(probe)
      }
      requestAnimationFrame(probe)
    })
    // A click where the link is on screen: locator.click() would first
    // scroll the sticky masthead's link into view, which moves the page.
    const box = await page
      .locator('.masthead__lang a[hreflang="es"]')
      .boundingBox()
    await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2)
    await page.waitForURL(/\/es\/recipes\/crema-catalana$/)
    await expect(page.locator('h1').first()).toContainText('Crema catalana')
    await expect(page.locator('html')).toHaveAttribute('lang', 'es')
    // The switch has let go of the page once the body's held height is gone.
    await expect
      .poll(() => page.evaluate(() => document.body.style.minHeight))
      .toBe('')
    await page.waitForTimeout(500)

    const frames = await page.evaluate(() => {
      window.__stop = true
      return window.__frames
    })
    expect(frames.length).toBeGreaterThan(10)
    expect(frames.filter((shown) => !shown)).toHaveLength(0)
    const after = await page.evaluate(() => window.scrollY)
    expect(Math.abs(after - before)).toBeLessThan(80)
    await context.close()
  })
})

test.describe('switching from the menu', () => {
  test('the menu stays open and changes language with the page', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 393, height: 851 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()
    await visit(page, '/en/recipes/crema-catalana')
    await page.click('button.masthead__toggle')
    const spanish = page.locator('.drawer__lang-btn[hreflang="es"]')
    await expect(spanish).toBeVisible()
    await spanish.tap()
    await page.waitForURL(/\/es\/recipes\/crema-catalana$/)
    await expect(page.locator('.drawer__menu')).toContainText('Recetas')
    await expect(spanish).toBeVisible()
    await expect(spanish).toHaveClass(/is-active/)
    await context.close()
  })

  test('closing the menu after a switch returns the reader to their place', async ({
    browser,
  }) => {
    const context = await browser.newContext({
      viewport: { width: 393, height: 851 },
      hasTouch: true,
      isMobile: true,
    })
    const page = await context.newPage()
    await visit(page, '/en/recipes/crema-catalana')
    await page.evaluate(() => window.scrollTo(0, 600))
    await page.waitForTimeout(300)
    const before = await page.evaluate(() => window.scrollY)
    expect(before).toBeGreaterThan(400)
    // A click from the page itself: Playwright's own would scroll the toggle
    // into view first, which moves the page.
    await page.evaluate(() =>
      document.querySelector('button.masthead__toggle').click(),
    )
    await page.locator('.drawer__lang-btn[hreflang="es"]').tap()
    await page.waitForURL(/\/es\/recipes\/crema-catalana$/)
    await expect(page.locator('.drawer__menu')).toContainText('Recetas')
    await page.locator('.drawer__close').tap()
    await expect(page.locator('.drawer__menu')).toBeHidden()
    await page.waitForTimeout(300)
    const after = await page.evaluate(() => window.scrollY)
    expect(Math.abs(after - before)).toBeLessThan(80)
    await context.close()
  })
})

test.describe('switching while editing', () => {
  test('two quick switches leave nothing behind', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'the masthead languages show from md up')
    await page.setViewportSize({ width: 1280, height: 800 })
    await openEdit(page, '/en/recipes/crema-catalana')
    const click = (code) =>
      page.evaluate(
        (c) =>
          document.querySelector(`.masthead__lang a[hreflang="${c}"]`).click(),
        code,
      )
    // Spanish, and straight back while the Spanish form is still building.
    await click('es')
    await page.waitForURL(/\/es\/recipes\/crema-catalana#edit$/)
    await click('en')
    await page.waitForURL(/\/en\/recipes\/crema-catalana#edit$/)
    await page.waitForTimeout(3000)
    await expect(page.locator('.edit-form-still')).toHaveCount(0)
    expect(await page.evaluate(() => document.body.style.minHeight)).toBe('')
    await expect(page.locator('.edit-form')).toBeVisible()
  })

  test('the form never leaves the screen, and the page stays put', async ({
    page,
    isMobile,
  }) => {
    test.skip(isMobile, 'the masthead languages show from md up')
    await page.setViewportSize({ width: 1280, height: 800 })
    await openEdit(page, '/en/recipes/crema-catalana')
    await page.waitForTimeout(1000)
    await page.evaluate(() => window.scrollTo(0, 600))
    // Every frame from the click until the new form settles: whether a form
    // shows (the new one or the still copy of the old), and the scroll.
    await page.evaluate(() => {
      window.__frames = []
      window.__stop = false
      const tick = () => {
        window.__frames.push({
          form: !!document.querySelector('.edit-form, .edit-form-still'),
          y: Math.round(window.scrollY),
        })
        if (!window.__stop) requestAnimationFrame(tick)
      }
      requestAnimationFrame(tick)
    })
    // A click from the page itself: Playwright's own would scroll the link
    // into view first.
    await page.evaluate(() =>
      document.querySelector('.masthead__lang a[hreflang="es"]').click(),
    )
    await page.waitForURL(/\/es\/recipes\/crema-catalana#edit$/)
    // The switch lets go once the new form is built: the still copy and the
    // body's held height go together.
    await expect
      .poll(() =>
        page.evaluate(
          () =>
            !document.querySelector('.edit-form-still') &&
            document.body.style.minHeight === '',
        ),
      )
      .toBe(true)
    await page.waitForTimeout(500)
    const frames = await page.evaluate(() => {
      window.__stop = true
      return window.__frames
    })
    expect(frames.filter((f) => !f.form)).toEqual([])
    expect(frames.filter((f) => Math.abs(f.y - 600) > 40)).toEqual([])
  })

  test('the form stays open, in the other language', async ({ browser }) => {
    const context = await browser.newContext({
      viewport: { width: 1280, height: 800 },
    })
    const page = await context.newPage()
    await openEdit(page, '/en/recipes/crema-catalana')
    const spanish = page.locator('.masthead__lang a[hreflang="es"]')
    await expect(spanish).toHaveAttribute(
      'href',
      '/es/recipes/crema-catalana#edit',
    )
    await spanish.click()
    await page.waitForURL(/\/es\/recipes\/crema-catalana#edit$/)
    await expect(page.locator('.edit-form')).toBeVisible()
    await expect(page.locator('#title')).toHaveValue(/Crema catalana/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'es')

    // Back again: the form shows each translation as Drupal holds it, and
    // neither language gains a draft of the other's text.
    await page.locator('.masthead__lang a[hreflang="en"]').click()
    await page.waitForURL(/\/en\/recipes\/crema-catalana#edit$/)
    await expect(page.locator('.edit-form')).toBeVisible()
    await page.waitForTimeout(1500)
    const drafts = await page.evaluate(() =>
      Object.keys(window.$nuxt.$store.state.drafts.drafts || {}),
    )
    expect(drafts).toEqual([])
    await expect(page.locator('.draft-banner')).toHaveCount(0)
    await context.close()
  })
})
