/**
 * What this site's Drupal answers that the mock's stock Umami does not.
 *
 * The preset is a plain Umami install with Druxt's modules. This site's
 * Drupal adds Search API Lunr, whose feed the build reads, and a consumer
 * with the password grant, which the sign-in form uses. It has the config page
 * the demo's links and commands come from. The site also asks for a view's
 * results with a query, which the preset does not record.
 *
 * Loaded by `decoupled-drupal-mock serve --extension`: scripts/dev.mjs.
 */

/** The consumer the site signs in through: `OAUTH_CLIENT_ID`'s default. */
const CLIENT_ID = 'umami_druxt'

/** The content types Drupal's search index holds, and the terms each has. */
const BUNDLES = {
  recipe: ['field_tags', 'field_recipe_category'],
  article: ['field_tags'],
  page: [],
}

/**
 * The `druxt_demo` config page, as druxt_umami.install creates it: the
 * addresses and the command the site shows about itself.
 */
const DEMO = {
  field_site_source: {
    uri: 'https://github.com/druxt/druxt-example-umami',
    title: 'View source',
  },
  field_druxt_docs: { uri: 'https://druxtjs.org', title: 'Docs' },
  field_druxt_source: {
    uri: 'https://github.com/druxt/druxt.js',
    title: 'Druxt on GitHub',
  },
  field_druxt_module: {
    uri: 'https://www.drupal.org/project/druxt',
    title: 'Druxt on drupal.org',
  },
  field_discord: { uri: 'https://discord.druxtjs.org', title: 'Discord' },
  field_devpod: {
    uri: 'https://devpod.sh/open#https://github.com/druxt/druxt-example-umami',
    title: 'Open in DevPod',
  },
  field_quickstart:
    'npx giget@1 gh:druxt/quickstart#develop my-druxt-site --install',
  field_twitter: '@DruxtJS',
}

const json = (status, body) => ({
  status,
  headers: { 'content-type': 'application/json' },
  body,
})

/** An answer's body as an object: the engine may hand back either. */
const parsed = (body) => (typeof body === 'string' ? JSON.parse(body) : body)

/** A URL's path and query, for a request to the engine. */
const local = (href) => href.replace(/^https?:\/\/[^/]+/, '')

/**
 * Every node of a bundle in a language, with the terms it references.
 *
 * @param {object} drupal - The engine.
 * @param {string} langcode - The language.
 * @param {string} bundle - The node type.
 * @returns {{nodes: object[], terms: Record<string, string>}} The nodes, and
 *   each referenced term's name by its ID.
 */
const nodesOf = (drupal, langcode, bundle) => {
  const nodes = []
  const terms = {}
  const include = BUNDLES[bundle].length
    ? `&include=${BUNDLES[bundle].join(',')}`
    : ''
  let url = `/${langcode}/jsonapi/node/${bundle}?page[limit]=50${include}`
  // A collection is read page by page, as far as it has a next one.
  for (let page = 0; url && page < 20; page++) {
    const answer = drupal.handle('GET', url)
    if (answer.status !== 200) break
    const document = parsed(answer.body)
    nodes.push(...(document.data || []))
    for (const term of document.included || []) {
      terms[term.id] = (term.attributes || {}).name
    }
    const next = ((document.links || {}).next || {}).href
    url = next ? local(next) : null
  }
  return { nodes, terms }
}

/** The names of the terms a field references, joined as the feed joins them. */
const namesOf = (node, field, terms) => {
  const data = ((node.relationships || {})[field] || {}).data || []
  return (Array.isArray(data) ? data : [data])
    .map((term) => terms[term.id])
    .filter(Boolean)
    .join(',')
}

/**
 * The search feed, as Search API Lunr writes it: one document per node and
 * language, keyed by its ID, with each field's value as stored.
 *
 * @param {object} drupal - The engine.
 * @param {string[]} langcodes - The languages the preset holds.
 * @returns {Record<string, object>} The documents.
 */
const searchFeed = (drupal, langcodes) => {
  const documents = {}
  for (const langcode of langcodes) {
    for (const bundle of Object.keys(BUNDLES)) {
      const { nodes, terms } = nodesOf(drupal, langcode, bundle)
      for (const node of nodes) {
        const fields = node.attributes || {}
        const nid = fields.drupal_internal__nid
        const id = `entity:node/${nid}:${langcode}`
        const alias = (fields.path || {}).alias
        documents[id] = {
          _id: id,
          url: `/${langcode}${alias || `/node/${nid}`}`,
          // A page's body is core's own field, an article's is Umami's.
          field_body: (fields.field_body || fields.body || {}).value || '',
          field_ingredients: (fields.field_ingredients || []).join(','),
          field_recipe_category: namesOf(node, 'field_recipe_category', terms),
          field_recipe_instruction:
            (fields.field_recipe_instruction || {}).value || '',
          field_tags: namesOf(node, 'field_tags', terms),
          title: fields.title,
          type: bundle,
          uuid: node.id,
        }
      }
    }
  }
  return documents
}

/** The refresh tokens this extension issued, and whose each one is. */
const refreshes = (state) => {
  if (!state.has('umami:refreshes')) state.set('umami:refreshes', new Map())
  return state.get('umami:refreshes')
}

/** A token document for a user, as Simple OAuth answers the grant. */
const tokenFor = ({ drupal, state }, name) => {
  const token = drupal.tokenFor(name)
  refreshes(state).set(token.refresh, name)
  return json(200, {
    token_type: 'Bearer',
    expires_in: Math.round((token.expires - token.issued) / 1000),
    access_token: token.access,
    refresh_token: token.refresh,
  })
}

/** The page size of the media library's View. */
const LIBRARY_PAGE = 24

/**
 * The media library's View, filtered and paged as the media browser asks.
 *
 * @param {object} request - The request, for the media library's display.
 * @param {object} document - The display as it was recorded, in full.
 * @returns {object} The page asked for, its thumbnails and the count of
 *   every match.
 */
const mediaLibrary = ({ drupal, url, path, headers }, document) => {
  const query = url.searchParams
  const bundle = query.get('views-argument[0]')
  const name = (query.get('views-filter[name]') || '').toLowerCase()
  const matches = (document.data || []).filter(
    ({ type, attributes }) =>
      (!bundle || type === `media--${bundle}`) &&
      (attributes.name || '').toLowerCase().includes(name)
  )
  // The mock's own address, which the recorded link has, and this query.
  const { self } = document.links
  const start = (Number(query.get('page')) || 0) * LIBRARY_PAGE
  const data = matches.slice(start, start + LIBRARY_PAGE)
  const answer = {
    ...document,
    data,
    links: {
      ...document.links,
      self: {
        ...self,
        href: String(Object.assign(new URL(self.href), { search: url.search })),
      },
    },
    meta: { ...document.meta, count: matches.length },
  }
  if (query.get('include') === 'thumbnail') {
    const root = url.origin + path.replace(/\/views\/.*$/, '')
    answer.included = data
      .map(({ relationships }) => (relationships.thumbnail || {}).data)
      .filter(Boolean)
      .map(({ id }) => drupal.handle('GET', `${root}/file/file/${id}`, headers))
      .filter(({ status }) => status === 200)
      .map(({ body }) => parsed(body).data)
  }
  return answer
}

/** The config page as JSON:API answers it. The page has one language. */
const demoPage = () =>
  json(200, {
    data: [
      {
        type: 'config_pages--druxt_demo',
        id: '429d8b9f-2b0d-4d9c-bc7a-186b408c2c2e',
        attributes: DEMO,
        relationships: {},
      },
    ],
  })

/** JSON:API's index with the config page in it: Druxt asks for nothing else. */
const withDemoPage = (index) => ({
  ...index,
  links: {
    ...index.links,
    'config_pages--druxt_demo': {
      href: `${index.links.self.href}/config_pages/druxt_demo`,
    },
  },
})

const refused = (description) =>
  json(400, { error: 'invalid_grant', error_description: description })

export default {
  name: 'umami',

  routes: {
    'GET /jsonapi/config_pages/druxt_demo': demoPage,
    'GET /en/jsonapi/config_pages/druxt_demo': demoPage,
    'GET /es/jsonapi/config_pages/druxt_demo': demoPage,

    // Search API Lunr's settings: one server, one index, one file.
    'GET /js-search/settings': ({ url }) =>
      json(200, {
        servers: {
          druxt: {
            indexes: {
              default: { fileList: [`${url.origin}/js-search/index-0.json`] },
            },
          },
        },
      }),

    'GET /js-search/index-0.json': ({ drupal }) =>
      json(200, searchFeed(drupal, Object.keys(drupal.manifest.languages))),

    // The site's consumer and its password grant. The preset has neither:
    // its accounts sign in here, and every other request is the engine's.
    'POST /oauth/token': (request) => {
      const { drupal, url, headers, body, state } = request
      const form = new URLSearchParams(body || '')
      if (form.get('client_id') !== CLIENT_ID) {
        return drupal.handle('POST', url.href, headers, body)
      }
      if (form.get('grant_type') === 'password') {
        // The engine checks the password as Drupal's own login does.
        const login = drupal.handle(
          'POST',
          `${url.origin}/user/login?_format=json`,
          { 'content-type': 'application/json' },
          JSON.stringify({
            name: form.get('username'),
            pass: form.get('password'),
          })
        )
        return login.status === 200
          ? tokenFor(request, form.get('username'))
          : refused('The user credentials were incorrect.')
      }
      if (form.get('grant_type') === 'refresh_token') {
        // A refresh token is spent when used, as Simple OAuth spends it.
        const held = refreshes(state)
        const name = held.get(form.get('refresh_token'))
        if (!name) return refused('The refresh token is invalid.')
        held.delete(form.get('refresh_token'))
        return tokenFor(request, name)
      }
      return json(400, { error: 'unsupported_grant_type' })
    },
  },

  // The preset records each view display at its bare path, and the engine
  // answers 404 to one with a query. A query that only picks fields is
  // answered with the display's own recording, which holds every field. The
  // media library's is filtered and paged from its recording. Any other query
  // keeps the 404, since the recording would not be an answer to it.
  answer: (request, next) => {
    const answered = next()
    if (
      request.method === 'GET' &&
      answered.status === 200 &&
      /^(\/\w+)?\/jsonapi$/.test(request.path)
    ) {
      return { ...answered, body: withDemoPage(parsed(answered.body)) }
    }
    if (
      request.method === 'GET' &&
      answered.status === 404 &&
      /\/jsonapi\/views\/[^/]+\/[^/]+$/.test(request.path)
    ) {
      const keys = [...request.url.searchParams.keys()]
      const library = request.path.endsWith('/views/media_library/widget')
      const asked = keys.filter((key) => !key.startsWith('fields['))
      const known = [
        'views-argument[0]',
        'views-filter[name]',
        'page',
        'include',
      ]
      if (
        !keys.length ||
        asked.some((key) => !library || !known.includes(key))
      ) {
        return answered
      }
      const bare = request.drupal.handle(
        'GET',
        request.url.origin + request.path,
        request.headers
      )
      if (bare.status === 200) {
        return library
          ? { ...bare, body: mediaLibrary(request, parsed(bare.body)) }
          : bare
      }
    }
    return answered
  },
}
