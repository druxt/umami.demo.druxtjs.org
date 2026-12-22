const { test, expect } = require('@playwright/test')
// cspell:ignore Añadir Tiempo preparación Archivado Borrador Difícil Fácil Huevo Medio Postres Publicado Vegetariano etiqueta ingrediente
const { ARTICLE, RECIPE, watchErrors, openEdit, signIn } = require('./helpers')

// The edit form, as a visitor sees it: every widget renders from Drupal's
// form display, the media widget shows the photograph the node has, and
// the lists are the recipe's own.
test.describe('edit form', () => {
  test('the article form shows its photograph as the selection', async ({
    page,
  }) => {
    const errors = watchErrors(page)
    await openEdit(page, ARTICLE)
    const image = page.locator('.edit-media img')
    await expect(image).toBeVisible()
    await expect
      .poll(() => image.evaluate((img) => img.naturalWidth))
      .toBeGreaterThan(0)
    await expect(page.locator('.edit-media__name')).not.toBeEmpty()
    expect(errors).toEqual([])
  })

  test('the recipe form lists ingredients and numbered steps', async ({
    page,
  }) => {
    await openEdit(page, RECIPE)
    await expect
      .poll(() => page.locator('.edit-list__input').count())
      .toBeGreaterThan(3)
    await expect
      .poll(() => page.locator('.edit-steps__input').count())
      .toBeGreaterThan(2)
    await expect(page.locator('.edit-list__grip').first()).toBeVisible()
    await expect(page.locator('#title')).toHaveValue(/Crema catalana/)
  })

  // Saving says so: Drupal has it, and the static pages follow once the site
  // has rebuilt. The original title is saved back after.
  test('a save is confirmed, and says when the pages catch up', async ({
    page,
  }) => {
    await signIn(page)
    await openEdit(page, RECIPE)
    const title = page.locator('#title')
    const original = await title.inputValue()
    const save = page.locator('.edit-actions__save')
    const toast = page.locator('.b-toast', { hasText: 'Saved to Drupal' })
    for (const value of [`${original} (saved)`, original]) {
      await title.fill(value)
      await save.click()
      await expect(toast.last()).toBeVisible()
      await expect(toast.last()).toContainText('rebuilds')
      await expect(save).toBeDisabled()
      await page.locator('.b-toast .close').last().click()
      await expect(toast).toHaveCount(0)
    }
  })

  // Beside the frontend's Edit tab, the operations Drupal offers this editor,
  // in the page's language, open Drupal's own screens on this origin. The
  // sign-in opened a Drupal session too, so they open signed in.
  test('an editor opens Drupal’s own screens from the tabs, signed in', async ({
    page,
  }) => {
    await page.goto(RECIPE)
    await expect(page.locator('.drupal-links__toggle')).toHaveCount(0)
    await signIn(page)
    await page.goto('/es/recipes/crema-catalana')
    await page.locator('.drupal-links__toggle').click()
    const items = page.locator('.drupal-links__item')
    await expect(items).toHaveCount(4)
    await expect(items.first()).toHaveAttribute(
      'href',
      /^\/es\/node\/\d+\/edit$/,
    )
    await expect(page.locator('.page-tabs__tab')).toHaveCount(2)
    // Drupal's edit form, not its login form.
    await page.goto(await items.first().getAttribute('href'))
    await expect(
      page.locator('form.node-form, form[id^="node-"]').first(),
    ).toBeVisible()
    await expect(page.locator('#user-login-form')).toHaveCount(0)
  })

  test('a visitor is asked to sign in rather than shown Save', async ({
    page,
  }) => {
    await openEdit(page, RECIPE)
    await expect(page.locator('.edit-actions__signin')).toBeVisible()
    await expect(page.locator('.edit-actions__save')).toHaveCount(0)
  })

  test('the Spanish recipe form is Spanish throughout', async ({ page }) => {
    await openEdit(page, `/es${RECIPE.replace(/^\/en/, '')}`)
    const form = page.locator('.edit-form')

    // Drupal's own labels, and the widgets' words around them.
    await expect(form).toContainText('Tiempo de preparación')
    await expect(form).toContainText('+ Añadir ingrediente')
    await expect(form).not.toContainText('Añadir an ')
    await expect(form.locator('input[placeholder="Añadir etiqueta"]')).toHaveCount(1)

    // The terms and the allowed values, as Drupal translates them.
    await expect(form).toContainText('Huevo')
    await expect(form).not.toContainText(/\bEgg\b/)
    const difficulty = form.locator('select:has(option[value="medium"])')
    await expect(difficulty.locator('option')).toContainText(['Fácil', 'Medio', 'Difícil'])

    // "Tiempo de preparación" wraps, and the four controls still line up.
    await page.setViewportSize({ width: 1280, height: 900 })
    const bottoms = await form
      .locator('.edit-form__numbers .edit-field > :nth-child(2)')
      .evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().bottom)))
    expect(bottoms).toHaveLength(4)
    expect(Math.max(...bottoms) - Math.min(...bottoms)).toBeLessThanOrEqual(2)

    // The recipe's category, chosen among every category, in Spanish.
    await expect(form.locator('.edit-segments__option')).toHaveCount(5)
    await expect(form.locator('.edit-segments__option.is-on')).toHaveText('Postres')

    // The workflow state in Spanish.
    await expect(form).toContainText('Publicado')
    await expect(form).not.toContainText(/\bPublished\b/)
  })
})
