import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  otherLang,
  sectionId,
  isTranslation,
  labelsFrom,
  freshFor,
  stringMap,
  templateMap,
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

test('the site strings translate by their text, with their values', () => {
  const tr = stringMap(
    {
      recipe: { prep: 'Prep', min: '{n} min' },
      listing: { medium: 'Medium' },
      article: { readTime: '{n} min read' },
    },
    {
      recipe: { prep: 'Preparación', min: '{n} min' },
      listing: { medium: 'Media' },
      article: { readTime: '{n} min de lectura' },
    }
  )
  assert.equal(tr('Prep'), 'Preparación')
  assert.equal(tr('  Prep \n'), '  Preparación \n')
  assert.equal(tr('4 min read'), '4 min de lectura')
  assert.equal(tr('60 min · Medium'), '60 min · Media')
  assert.equal(tr('Crema catalana'), null)
  assert.equal(tr(''), null)
})

test('a count in a string never matches words in a sentence', () => {
  const tr = stringMap(
    { position: '{n} of {count}', waiting: 'Waiting for {name} to deal' },
    { position: '{n} de {count}', waiting: 'Esperando a que {name} reparta' }
  )
  assert.equal(
    tr('Explore recipes across every type of occasion, and skill level'),
    null
  )
  assert.equal(tr('2 of 5'), '2 de 5')
  assert.equal(
    tr('Waiting for Sam Lee to deal'),
    'Esperando a que Sam Lee reparta'
  )
  assert.equal(tr('Waiting for a b c d e f to deal'), null)
})

test('a config entity is in the language it was asked for', () => {
  const view = {
    attributes: { langcode: 'en', dependencies: {}, label: 'Inicio' },
  }
  assert.equal(isTranslation(view, 'es'), true)
  assert.equal(isTranslation({ attributes: { langcode: 'en' } }, 'es'), false)
})

test('a sentence with markup in it turns over as a whole', () => {
  const tr = templateMap(
    { body: '{component} reads the {form} form display.', other: 'Plain' },
    {
      body: '{component} lee la presentación del formulario {form}.',
      other: 'Llano',
    }
  )
  // The text around each element, as the page has it.
  assert.deepEqual(tr(['', '  reads the\n  ', ' form display. ']), [
    '',
    ' lee la presentación del formulario ',
    '.',
  ])
  assert.equal(tr(['', ' reads the ', ' form display, mostly.']), null)
  assert.equal(tr(['Plain']), null)
})

test('a sentence whose values change places is left as it is', () => {
  const tr = templateMap({ a: '{x} before {y}' }, { a: '{y} antes de {x}' })
  assert.equal(tr(['', ' before ', '']), null)
})

test('values with only spaces between them are no sentence', () => {
  const tr = templateMap(
    { long: '{d} {month} {y}' },
    { long: '{d} de {month} de {y}' }
  )
  assert.equal(tr(['', ' ', ' ', '']), null)
})

test('a template line break between parts is only a space', () => {
  const tr = stringMap(
    { article: 'Article', readTime: '{n} min read' },
    { article: 'Artículo', readTime: '{n} min de lectura' }
  )
  assert.equal(
    tr('\n  Article ·\n  2 min read\n'),
    '\n  Artículo · 2 min de lectura\n'
  )
})

test('a plural message matches the alternative that rendered', () => {
  const tr = stringMap(
    { cards: '{n} card | {n} cards', results: 'result | results' },
    { cards: '{n} carta | {n} cartas', results: 'resultado | resultados' }
  )
  assert.equal(tr('3 cards'), '3 cartas')
  assert.equal(tr('1 card'), '1 carta')
  assert.equal(tr('results'), 'resultados')
})

test('a message with a separator in it matches as a whole', () => {
  const tr = stringMap(
    { turn: 'Round {round} of {rounds} · turn {turn}' },
    { turn: 'Ronda {round} de {rounds} · turno {turn}' }
  )
  assert.equal(tr('Round 1 of 3 · turn 2'), 'Ronda 1 de 3 · turno 2')
})

test('a dollar sign in a value or a translation is kept as written', () => {
  const tr = stringMap(
    { price: 'Costs {name}', cheap: 'Under $5' },
    { price: 'Cuesta {name}', cheap: 'Menos de $$5' }
  )
  assert.equal(tr('Costs $$1'), 'Cuesta $$1')
  assert.equal(tr('Under $5'), 'Menos de $$5')
})
