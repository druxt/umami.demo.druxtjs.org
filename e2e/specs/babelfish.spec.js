const { test, expect } = require('@playwright/test')
// cspell:ignore Artículo Comida Revista Artículos Buscar cada tipo Cuéntanos formulario lectura parece presentación renderizado validado Elaboración Esta Ingredientes Preparación recetas semana
const { openEdit, visit } = require('./helpers')

/** The element matching `text` now, held by place so it can change. */
async function byText(page, selector, text) {
  const all = page.locator(selector)
  const texts = await all.allTextContents()
  return all.nth(texts.findIndex((t) => t.trim() === text))
}

// The Babelfish shows any part of a page in the other language: under the
// pointer on a screen with one, or tapped on a touch screen.
const RECIPE = '/en/recipes/crema-catalana'

const fish = (page) => page.locator('.babelfish-button:visible').first()

/** Turn the fish on and wait until the other language is in. */
async function fishOn(page) {
  await fish(page).click()
  await expect(fish(page)).toHaveAttribute('aria-pressed', 'true')
  await expect(page.locator('html')).toHaveAttribute(
    'data-babel-status',
    /ready|partial/,
  )
}

test.describe('the Babelfish, with a pointer', () => {
  test.skip(({ isMobile }) => isMobile, 'a pointer hovers')

  test('shows the section under the pointer in Spanish', async ({ page }) => {
    await visit(page, RECIPE)
    await fishOn(page)
    await expect(page.locator('body')).toHaveClass(/is-babelfish/)

    const ingredients = page.locator('.recipe-ingredients')
    await ingredients.hover()
    await expect(ingredients).toHaveAttribute('lang', 'es')
    await expect(ingredients.locator('h2')).toHaveText('Ingredientes')
    const spanishFirst = await ingredients
      .locator('.list-group-item')
      .first()
      .textContent()

    // Away from it, it is English again.
    await page.locator('.node-head__title').hover()
    await expect(ingredients).not.toHaveAttribute('lang', 'es')
    await expect(ingredients.locator('h2')).toHaveText('Ingredients')
    await expect(
      ingredients.locator('.list-group-item').first(),
    ).not.toHaveText(spanishFirst)

    // The title is a section of its own.
    const title = page.locator('.node-head__title')
    await expect(title).toHaveAttribute('lang', 'es')
    await expect(title).toHaveText(/Crema catalana/)
  })

  test('shows site text and the menu in Spanish', async ({ page }) => {
    await visit(page, RECIPE)
    await fishOn(page)
    const demo = page.locator('.site-footer__col--demo')
    await demo.hover()
    await expect(demo.locator('.site-footer__kicker')).toHaveText(
      'Esta demo',
    )
    const menu = page.locator('.site-footer__col--menu')
    await menu.hover()
    await expect(menu).toHaveAttribute('lang', 'es')
    await expect(menu.locator('.site-footer__link').first()).toHaveText(
      /Inicio|Artículos|Recetas/,
    )

    const main = page.locator('.masthead__menu-section')
    await main.hover()
    await expect(main).toHaveAttribute('lang', 'es')
    await expect(main).toContainText('Recetas')
  })

  test('the footer still shows in Spanish on the next page', async ({
    page,
  }) => {
    await visit(page, RECIPE)
    await fishOn(page)
    // A link followed in the page, so the footer stays as it is.
    await page.locator('.site-footer__link', { hasText: 'Articles' }).click()
    await page.waitForURL(/\/en\/articles$/)
    await expect(page.locator('html')).toHaveAttribute(
      'data-babel-status',
      /ready|partial/,
    )
    const registered = await page.evaluate(() =>
      Object.keys(window.$nuxt.$store.state.babel.registry),
    )
    expect(registered.some((k) => k.startsWith('block_content--'))).toBe(true)
  })

  test('the front page turns over, card by card and label by label', async ({
    page,
  }) => {
    await visit(page, '/en')
    await fishOn(page)

    // A card's title is Drupal's, in the other language.
    const teaser = page.locator('.teaser').first()
    const title = teaser.locator('.teaser__title')
    const english = await title.textContent()
    await title.hover()
    await expect(title).not.toHaveText(english)
    await expect(teaser).toHaveAttribute('lang', 'es')

    // The site's own words, outside any section.
    const label = await byText(page, '.band__label', 'This week')
    await label.hover()
    await expect(label).toHaveText('Esta semana')

    // A collection is a term, named in Spanish.
    const collection = await byText(page, '.collections__link', 'Alcohol free')
    await collection.hover()
    await expect(collection).toHaveText('Sin alcohol')

    // The view's header is config, translated in Drupal, and a sentence
    // with "of" in it is never taken for "{n} of {count}".
    const header = page.locator('.band__title p').first()
    await header.hover()
    await expect(header).toHaveText(/^Explore recetas para cada tipo/)

    // A banner in Spanish keeps its height.
    const track = page.locator('.carousel__track')
    const height = (await track.boundingBox()).height
    await page.locator('.carousel__slide--on .banner__summary').hover()
    await expect(page.locator('.carousel__slide--on [data-babel-peek]')).toHaveCount(1)
    expect((await track.boundingBox()).height).toBe(height)

    // Away from it, it is English again.
    await page.locator('.masthead__wordmark').hover()
    await expect(label).toHaveText('This week')
    await expect(title).toHaveText(english)
  })

  test('labels turn over, and links keep the fish', async ({ page }) => {
    await visit(page, RECIPE)
    await fishOn(page)
    const prep = page.locator('.stat-grid__label', { hasText: 'Prep' })
    await prep.hover()
    await expect(prep).toHaveText('Preparación')

    const link = page.locator('.recipe-tags a').first()
    await link.hover()
    expect(
      await link.evaluate((el) => getComputedStyle(el).cursor),
    ).toContain('babelfish.svg')

    // A click still follows it.
    await link.click()
    await expect(page).not.toHaveURL(new RegExp(`${RECIPE}$`))
  })

  test('the search panel turns over, field and all', async ({ page }) => {
    await visit(page, '/en')
    await fishOn(page)
    await page.locator('[aria-controls="search"]').first().click()
    const heading = page.locator('#search h2')
    await heading.hover()
    await expect(heading).toHaveText('Buscar')
    const field = page.locator('#search input').first()
    await field.hover()
    await expect(field).toHaveAttribute('placeholder', 'Buscar recetas')

    // A result from anywhere on the site, not only from this page.
    await field.fill('mishaps')
    const result = page.locator('#search .teaser__title').first()
    await expect(result).toContainText('mishaps')
    // Fetched once it shows, so it turns over a moment later.
    await expect(async () => {
      await heading.hover()
      await result.hover()
      await expect(result).not.toContainText('mishaps', { timeout: 500 })
    }).toPass()
  })

  test('sentences with code in them turn over whole', async ({ page }) => {
    await visit(page, '/en/contact')
    await fishOn(page)

    // The note under the form, from the code in the middle of it.
    const note = page.locator('.druxt-note code', { hasText: 'contact_message' })
    // Forced: the code moves as the words around it change.
    await note.hover({ force: true })
    await expect(page.locator('[data-babel-peek]')).toContainText(
      'lee la presentación del formulario contact_message',
    )

    // The feedback block in the footer.
    const title = page.locator('.feedback__title')
    await title.hover()
    await expect(title).toHaveText('Cuéntanos qué te parece')
    const copy = page.locator('.feedback__copy span')
    await copy.hover()
    await expect(copy).toContainText('renderizado por DruxtEntityForm y validado')

    // And back when the pointer moves on.
    await page.locator('.masthead__wordmark').hover()
    await expect(copy).toContainText('rendered by DruxtEntityForm and validated')
  })

  test('the featured articles beside an article turn over', async ({
    page,
  }) => {
    await visit(page, '/en/articles/give-your-oatmeal-the-ultimate-makeover')
    await fishOn(page)

    // The type and reading time in the rail beside the headline.
    const rail = page.locator('.article-page__rail')
    await rail.hover()
    await expect(rail).toContainText(/Artículo\s*\d+ min de lectura/)

    const title = page.locator('.article-page__more .recipe-card__title').first()
    await title.scrollIntoViewIfNeeded()
    const english = await title.textContent()
    await title.hover()
    await expect(title).not.toHaveText(english)
  })

  test('Escape turns it off', async ({ page }) => {
    await visit(page, RECIPE)
    await fishOn(page)
    await page.keyboard.press('Escape')
    await expect(fish(page)).toHaveAttribute('aria-pressed', 'false')
    await expect(page.locator('body')).not.toHaveClass(/is-babelfish/)
  })

  test('a section with no translation says so', async () => {
    test.skip(
      true,
      'every node in the demo content has a Spanish translation; the check is in utils/babel.test.mjs',
    )
  })
})

test.describe('the Babelfish, by touch', () => {
  test.skip(({ isMobile }) => !isMobile, 'a touch screen taps')

  test('the edit form still takes taps with the fish on', async ({ page }) => {
    await openEdit(page, RECIPE)
    await fishOn(page)
    // The settings, closed on a phone, hold the form's checkboxes.
    await page.locator('.edit-form__settings summary').tap()
    const box = page.locator('.edit-form input[type="checkbox"]').first()
    const before = await box.isChecked()
    await page.locator(`label[for="${await box.getAttribute('id')}"]`).tap()
    await expect(box).toBeChecked({ checked: !before })
  })

  test('a tapped card turns over, and a second tap follows it', async ({
    page,
  }) => {
    await visit(page, '/en')
    await fishOn(page)
    const title = page.locator('.teaser__title').first()
    const english = await title.textContent()
    await title.tap()
    await expect(title).not.toHaveText(english)
    await expect(page).toHaveURL(/\/en$/)
    await title.tap()
    await expect(page).not.toHaveURL(/\/en$/)
  })

  test('one thing at a time: a new tap puts the last one back', async ({
    page,
  }) => {
    await visit(page, '/en')
    await fishOn(page)
    const print = page.getByText('Umami Food Magazine', { exact: true }).first()
    await print.scrollIntoViewIfNeeded()
    await print.tap()
    await expect(page.getByText('Revista de Comida Umami')).toBeVisible()
    const title = page.locator('.feedback__title')
    await title.tap()
    await expect(title).toHaveText('Cuéntanos qué te parece')
    await expect(page.getByText('Umami Food Magazine', { exact: true }).first()).toBeVisible()

    const copy = page.locator('.feedback__copy span')
    await copy.tap({ position: { x: 20, y: 8 } })
    await expect(copy).toContainText('renderizado por DruxtEntityForm')
    await expect(title).toHaveText('Tell us what you think')

    // A tap on nothing to translate puts it all back.
    await page.locator('.feedback').tap({ position: { x: 4, y: 4 } })
    await expect(copy).toContainText('rendered by DruxtEntityForm')
  })

  test('the drawer menu turns over, and a second tap follows it', async ({
    page,
  }) => {
    await visit(page, '/en')
    await fishOn(page)
    await page.locator('[aria-controls="menu"]:visible').first().tap()
    await expect(page.locator('.drawer__link').first()).toBeVisible()
    const link = await byText(page, '.drawer__link', 'Articles')
    await link.tap()
    await expect(link).toHaveText('Artículos')
    await expect(page).toHaveURL(/\/en$/)
    await link.tap()
    await expect(page).toHaveURL(/\/en\/articles$/)
  })

  test('a tap shows a section in Spanish, and a second tap brings it back', async ({
    page,
  }) => {
    await visit(page, RECIPE)
    await fishOn(page)
    await expect(page.locator('.babelfish-pill')).toBeVisible()

    const method = page.locator('.recipe-method h2')
    await method.tap()
    await expect(method).toHaveText('Elaboración')
    await method.tap()
    await expect(method).toHaveText('Method')

    // A link inside a section is a section to translate, not a way out.
    const tag = page.locator('.recipe-tags a').first()
    await tag.tap()
    await page.waitForTimeout(500)
    await expect(page).toHaveURL(new RegExp(`${RECIPE}$`))

    await page.locator('.babelfish-pill button').tap()
    await expect(fish(page)).toHaveAttribute('aria-pressed', 'false')
  })
})

test('a language switch leaves nothing marked', async ({ page, isMobile }) => {
  await visit(page, RECIPE)
  await fishOn(page)
  await page.evaluate(() =>
    window.$nuxt.$store.commit('babel/mark', 'site:test'),
  )
  // On a phone the languages are in the menu, which works with the fish on.
  if (isMobile) await page.click('button[aria-label="Open menu"]')
  await page.locator('a[hreflang="es"]:visible').first().click()
  await page.waitForURL(/\/es\/recipes\//)
  const marked = await page.evaluate(() =>
    Object.keys(window.$nuxt.$store.state.babel.marked),
  )
  expect(marked).toEqual([])
})
