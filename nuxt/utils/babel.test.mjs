import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  otherLang,
  sectionId,
  isTranslation,
  labelsFrom,
  freshFor,
} from './babel.mjs'

test('the other language is the one not showing', () => {
  assert.equal(otherLang('en'), 'es')
  assert.equal(otherLang('es'), 'en')
})

test('a section is one field of one entity', () => {
  assert.equal(
    sectionId('node--recipe', 'abc', 'field_ingredients'),
    'node--recipe:abc:field_ingredients'
  )
})

test('an untranslated entity answers in the language it has', () => {
  assert.equal(isTranslation({ attributes: { langcode: 'en' } }, 'es'), false)
  assert.equal(isTranslation({ attributes: { langcode: 'es' } }, 'es'), true)
  // Not translatable at all, such as a file: nothing to tell apart.
  assert.equal(isTranslation({ attributes: {} }, 'es'), true)
  assert.equal(isTranslation(undefined, 'es'), false)
})

test('labels come from a schema in the other language', () => {
  assert.deepEqual(
    labelsFrom({
      fields: [
        { id: 'field_ingredients', label: { text: 'Ingredientes' } },
        { id: 'field_tags', label: {} },
      ],
    }),
    { field_ingredients: 'Ingredientes' }
  )
  assert.deepEqual(labelsFrom(null), {})
})

test('each answer checks the page is still the one it was asked for', () => {
  // Every new page is a new generation, even one at a path seen before.
  let page = 1
  const fresh = freshFor(() => page)
  assert.equal(fresh(), true)
  page = 2
  assert.equal(fresh(), false)
  page = 3
  assert.equal(fresh(), false)
})
