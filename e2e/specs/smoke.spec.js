const { test, expect } = require('@playwright/test')

// The smoke spec: what a visitor to the magazine sees and does, and nothing
// about how the site is built. It names pages by their headings and links by
// their words, so it reads the same site whether Nuxt 2 or a later Nuxt
// renders it, and whether Drupal or its mock answers. A port of the site to
// another Druxt line is done when this file, unchanged, passes on it.

// One width for every run: the menu is a row of links here and a drawer on a
// phone, and the drawer has specs of its own.
test.use({ viewport: { width: 1280, height: 900 } })

let errors

test.beforeEach(({ page }) => {
  errors = []
  page.on('pageerror', (error) => errors.push(String(error)))
})

// A page that throws still paints what the server sent, and then does nothing.
test.afterEach(() => {
  expect(errors).toEqual([])
})

/** The site's own menu, among the page's other navigation. */
const menu = (page) =>
  page.getByRole('navigation').filter({
    has: page.getByRole('link', { name: 'Recipes', exact: true }),
  })

test.describe('smoke', () => {
  test('the home page is the magazine, in English', async ({ page }) => {
    await page.goto('/en')
    await expect(page).toHaveTitle(/Umami/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'en')
    for (const name of ['Home', 'Articles', 'Recipes']) {
      await expect(
        menu(page).getByRole('link', { name, exact: true }).first(),
      ).toBeVisible()
    }
    // Drupal's front page content, not only the site's frame around it.
    await expect(
      page.getByRole('heading', { name: 'Recipe collections' }),
    ).toBeVisible()
  })

  test('the footer has the command and the links to start with', async ({
    page,
  }) => {
    await page.goto('/en')
    await expect(page.getByText(/^\$ npx giget/)).toBeVisible()
    for (const [name, address] of [
      ['GitHub', /^https:\/\/github\.com\/druxt\//],
      ['Discord', /^https:\/\/discord\.druxtjs\.org/],
      ['open this site in DevPod', /^https:\/\/devpod\.sh\/open#/],
    ]) {
      await expect(
        page.getByRole('link', { name, exact: true }).last(),
      ).toHaveAttribute('href', address)
    }
  })

  test('the menu leads to the recipes, and a recipe opens', async ({
    page,
  }) => {
    await page.goto('/en')
    await menu(page)
      .getByRole('link', { name: 'Recipes', exact: true })
      .first()
      .click()
    await expect(page).toHaveURL(/\/en\/recipes$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Recipes' }),
    ).toBeVisible()

    await page
      .getByRole('link', { name: /Deep mediterranean quiche/ })
      .first()
      .click()
    await expect(page).toHaveURL(/\/en\/recipes\/deep-mediterranean-quiche$/)
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Deep mediterranean quiche',
      }),
    ).toBeVisible()
  })

  test('the articles list opens an article', async ({ page }) => {
    await page.goto('/en/articles')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Articles' }),
    ).toBeVisible()
    await page
      .getByRole('link', { name: /Give it a go and grow your own herbs/ })
      .first()
      .click()
    await expect(page).toHaveURL(
      /\/en\/articles\/give-it-a-go-and-grow-your-own-herbs$/,
    )
    await expect(
      page.getByRole('heading', {
        level: 1,
        name: 'Give it a go and grow your own herbs',
      }),
    ).toBeVisible()
  })

  test('switching to Spanish keeps the page', async ({ page }) => {
    await page.goto('/en/recipes')
    await page
      .getByRole('navigation', { name: 'Language' })
      .getByRole('link', { name: 'Español' })
      .first()
      .click()
    await expect(page).toHaveURL(/\/es\/recipes$/)
    await expect(page.locator('html')).toHaveAttribute('lang', 'es')
    await expect(
      page.getByRole('heading', { level: 1, name: 'Recetas' }),
    ).toBeVisible()
    await expect(
      menu(page).getByRole('link', { name: 'Recipes', exact: true }),
    ).toHaveCount(0)
  })

  test('a Spanish address is a Spanish page from the server', async ({
    page,
  }) => {
    // The markup as the server sent it: what a crawler and a reader with
    // scripts off both get.
    const response = await page.request.get('/es/recipes')
    expect(response.status()).toBe(200)
    const html = await response.text()
    expect(html).toMatch(/<html[^>]*\slang="es"/)
    expect(html).toMatch(/<h1[^>]*>\s*Recetas\s*</)
  })

  test('search finds a recipe as it is typed', async ({ page }) => {
    // From the articles, where no recipe is listed: the link that appears is
    // the search's own.
    await page.goto('/en/articles')
    const result = page.getByRole('link', { name: /Fiery chili sauce/ })
    await expect(result).toHaveCount(0)
    // The button is in the markup before the site's script has taken the
    // page over, and a click before that opens nothing: try until it does.
    const field = page.getByRole('searchbox').first()
    await expect(async () => {
      await page.getByRole('button', { name: 'Search recipes' }).first().click()
      await expect(field).toBeVisible({ timeout: 2000 })
    }).toPass()
    await field.fill('chili')
    await expect(result.first()).toBeVisible()
    await result.first().click()
    await expect(page).toHaveURL(/\/en\/recipes\/fiery-chili-sauce$/)
    await expect(
      page.getByRole('heading', { level: 1, name: 'Fiery chili sauce' }),
    ).toBeVisible()
  })
})
