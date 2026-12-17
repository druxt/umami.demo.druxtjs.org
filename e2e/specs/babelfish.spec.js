const { test, expect } = require('@playwright/test')
// cspell:ignore Artículos Elaboración Esta Ingredientes
const { visit } = require('./helpers')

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
