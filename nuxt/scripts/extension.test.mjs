import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import extension from '../mock/extension.mjs'

const media = (n, type = 'image') => ({
  type: `media--${type}`,
  id: `m${n}`,
  attributes: { name: n % 2 ? `Pasta ${n}` : `Quiche ${n}` },
  relationships: { thumbnail: { data: { type: 'file--file', id: `f${n}` } } },
})
const recording = {
  // The mock's own address, which is not always the one it was asked at.
  links: {
    self: { href: 'http://public.test/en/jsonapi/views/media_library/widget' },
  },
  data: [
    ...Array.from({ length: 30 }, (_, n) => media(n)),
    media(99, 'remote_video'),
  ],
  meta: { count: 31 },
}

/** The engine, holding one recorded display at each bare path. */
const drupal = {
  handle: (method, href) => {
    const file = /\/en\/jsonapi\/file\/file\/(.+)$/.exec(href)
    return file
      ? { status: 200, body: { data: { type: 'file--file', id: file[1] } } }
      : { status: 200, body: recording }
  },
}
const ask = (view, params = {}) => {
  const url = new URL(`http://mock.test/en/jsonapi/views/${view}`)
  for (const [key, value] of Object.entries(params)) {
    url.searchParams.set(key, value)
  }
  return extension.answer(
    { method: 'GET', url, path: url.pathname, headers: {}, drupal },
    () => ({ status: 404 })
  )
}
const LIBRARY = 'media_library/widget'

test('a query that only picks fields gets the recorded display', () => {
  const answer = ask('featured/block_1', { 'fields[node--recipe]': 'title' })
  assert.equal(answer.status, 200)
  assert.equal(answer.body, recording)
})

test('a query the recording cannot answer keeps the 404', () => {
  assert.equal(ask('featured/block_1', { page: '1' }).status, 404)
  assert.equal(ask('featured/block_1').status, 404)
  assert.equal(ask(LIBRARY, { 'views-sort[name]': 'ASC' }).status, 404)
})

test('the media library is filtered by type and name', () => {
  const { body } = ask(LIBRARY, {
    'views-argument[0]': 'image',
    'views-filter[name]': 'pasta',
  })
  assert.equal(body.meta.count, 15)
  assert.ok(body.data.every(({ attributes }) => /Pasta/.test(attributes.name)))
  assert.equal(ask(LIBRARY, { 'views-filter[name]': 'zzz' }).body.meta.count, 0)
})

test('the media library is paged, with the thumbnails of its page', () => {
  const first = ask(LIBRARY, {
    'views-argument[0]': 'image',
    include: 'thumbnail',
  }).body
  const second = ask(LIBRARY, {
    'views-argument[0]': 'image',
    include: 'thumbnail',
    page: '1',
  }).body
  assert.equal(first.data.length, 24)
  assert.equal(second.data.length, 6)
  assert.equal(second.meta.count, 30)
  assert.deepEqual(
    second.included.map(({ id }) => id),
    second.data.map(({ id }) => id.replace('m', 'f'))
  )
})

test("the media library's self link is the mock's own address, with the query", () => {
  const { links } = ask(LIBRARY, {
    'views-argument[0]': 'image',
    page: '1',
  }).body
  assert.equal(
    links.self.href,
    'http://public.test/en/jsonapi/views/media_library/widget?views-argument%5B0%5D=image&page=1'
  )
})

test("the demo's config page holds what the site's Drupal installs", () => {
  // The values druxt_umami.install creates the page with, read from its PHP.
  const php = readFileSync(
    new URL(
      '../../drupal/web/modules/custom/druxt_umami/druxt_umami.install',
      import.meta.url
    ),
    'utf8'
  )
  const page = /ConfigPages::create\(\[([^;]+)\]\)->save/.exec(php)[1]
  const installed = {}
  for (const [, name, uri, title] of page.matchAll(
    /'(field_\w+)' => \['uri' => '([^']+)', 'title' => '([^']+)'\]/g
  )) {
    installed[name] = { uri, title }
  }
  for (const [, name, value] of page.matchAll(/'(field_\w+)' => '([^']+)'/g)) {
    installed[name] = value
  }
  assert.equal(Object.keys(installed).length, 8)
  for (const prefix of ['', '/en', '/es']) {
    const route = `GET ${prefix}/jsonapi/config_pages/druxt_demo`
    const { status, body } = extension.routes[route]()
    assert.equal(status, 200)
    assert.equal(body.data.length, 1)
    assert.equal(body.data[0].type, 'config_pages--druxt_demo')
    assert.deepEqual(body.data[0].attributes, installed)
  }
})

test("JSON:API's index lists the config page, where Druxt looks for it", () => {
  const index = {
    data: [],
    links: {
      self: { href: 'http://public.test/en/jsonapi' },
      'node--page': { href: 'http://public.test/en/jsonapi/node/page' },
    },
  }
  for (const path of ['/jsonapi', '/en/jsonapi']) {
    const { body } = extension.answer({ method: 'GET', path }, () => ({
      status: 200,
      body: JSON.stringify(index),
    }))
    assert.deepEqual(body.links, {
      ...index.links,
      'config_pages--druxt_demo': {
        href: 'http://public.test/en/jsonapi/config_pages/druxt_demo',
      },
    })
  }
})
