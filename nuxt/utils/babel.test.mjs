import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  otherLang,
  sectionId,
  isTranslation,
  labelsFrom,
  runUnlessStale,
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

test('a result for a page that has gone is thrown away', async () => {
  let path = '/en/a'
  const stale = await runUnlessStale(
    () => path,
    () => {
      path = '/en/b'
      return Promise.resolve(1)
    }
  )
  assert.deepEqual(stale, { stale: true })
  const fresh = await runUnlessStale(
    () => path,
    () => Promise.resolve(2)
  )
  assert.deepEqual(fresh, { stale: false, value: 2 })
})
