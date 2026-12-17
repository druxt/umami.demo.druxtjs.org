import { test } from 'node:test'
import assert from 'node:assert/strict'
import { flagFor, DEFAULT_REGION, SVG_REGIONS } from './flag.mjs'

const region = (...args) => flagFor(...args).region

test('a regional tag for the language picks its flag', () => {
  assert.equal(region('en', ['en-AU', 'en']), 'AU')
  assert.equal(region('en', ['en-GB']), 'GB')
  assert.equal(region('en', ['en-US']), 'US')
  assert.equal(region('en', ['en-NZ']), 'NZ')
  assert.equal(region('es', ['es-MX']), 'MX')
  assert.equal(region('es', ['es-AR']), 'AR')
})

test('the first regional tag for the language wins', () => {
  assert.equal(region('en', ['es-MX', 'en-AU']), 'AU')
  assert.equal(region('es', ['es-MX', 'en-AU']), 'MX')
})

test('no region falls back to the language home country', () => {
  assert.equal(region('en', ['en']), 'GB')
  assert.equal(region('es', ['es']), 'ES')
  assert.equal(region('en', []), 'GB')
  assert.equal(region('en', undefined), 'GB')
  assert.deepEqual(DEFAULT_REGION, { en: 'GB', es: 'ES' })
})

test('a region with no flag falls back to the default', () => {
  assert.equal(region('en', ['en-ZZ']), 'GB')
  assert.equal(region('en', ['en-419']), 'GB')
})

test('the emoji is the regional indicator pair', () => {
  assert.equal(flagFor('en', ['en-AU']).emoji, '🇦🇺')
  assert.equal(flagFor('es', ['es']).emoji, '🇪🇸')
})

test('Windows gets an SVG where one ships, and the code otherwise', () => {
  assert.ok(SVG_REGIONS.includes('AU'))
  const au = flagFor('en', ['en-AU'], { windows: true })
  assert.equal(au.svg, true)
  assert.equal(au.fallback, false)
  const india = flagFor('en', ['en-IN'], { windows: true })
  assert.equal(india.region, 'IN')
  assert.equal(india.svg, false)
  assert.equal(india.fallback, true)
  const elsewhere = flagFor('en', ['en-IN'])
  assert.equal(elsewhere.svg, false)
  assert.equal(elsewhere.fallback, false)
})
