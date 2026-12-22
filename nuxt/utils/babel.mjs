/**
 * The Babelfish's plain parts: which language is the other one, how a
 * section is named, and how to tell a translation from the original.
 */

/** The language that isn't showing. The site has two. */
export const otherLang = (current) => (current === 'es' ? 'en' : 'es')

/** One field of one entity, as the Babelfish marks it. */
export const sectionId = (type, id, field) => [type, id, field].join(':')

/**
 * Whether a resource is in the language asked for. Drupal answers a request
 * for a translation the entity doesn't have with the language it does have,
 * and a 200. A resource with no language at all, such as a file, counts.
 */
export const isTranslation = (resource, langcode) => {
  if (!resource) return false
  const attributes = resource.attributes || {}
  // Config, such as a view, keeps its own langcode; Drupal serves its
  // translated values in its place.
  if ('dependencies' in attributes) return true
  return attributes.langcode === undefined || attributes.langcode === langcode
}

/** A schema's field labels, by field. */
export const labelsFrom = (schema) =>
  Object.fromEntries(
    ((schema || {}).fields || [])
      .filter((field) => (field.label || {}).text)
      .map((field) => [field.id, field.label.text])
  )

/**
 * A check that the page an answer was asked for is still showing, for each
 * answer as it arrives. `getPage` names the page: a number each new page
 * moves on, so a visit back to a path is still a new page.
 */
export const freshFor = (getPage) => {
  const page = getPage()
  return () => getPage() === page
}

/** Every string in a nested message object, by its dotted key. */
const flatten = (messages, prefix = '', out = {}) => {
  for (const [key, value] of Object.entries(messages || {})) {
    const path = prefix ? `${prefix}.${key}` : key
    if (typeof value === 'string') out[path] = value
    else if (value && typeof value === 'object') flatten(value, path, out)
  }
  return out
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * The site's own strings, from one language's messages to another's, found
 * by their text: `tr('Prep')` is 'Preparación'. A string with values, such
 * as '{n} min read', matches any value and carries it across. Text made of
 * strings joined by ' · ' translates part by part. Anything else is null.
 */
const NUMERIC = new Set([
  'n',
  'count',
  'total',
  'shown',
  'max',
  'd',
  'y',
  'round',
  'rounds',
  'turn',
  'status',
])

export const stringMap = (from, to) => {
  const source = flatten(from)
  const target = flatten(to)
  const exact = new Map()
  const patterns = []
  // A plural message such as '{n} card | {n} cards' renders one of its
  // alternatives, so each is matched on its own, against the other
  // language's alternative in the same place.
  const pairs = []
  for (const [key, whole] of Object.entries(source)) {
    if (!target[key]) continue
    const from = whole.split(' | ')
    const to = target[key].split(' | ')
    from.forEach((text, i) =>
      pairs.push([text, to[Math.min(i, to.length - 1)]])
    )
  }
  for (const [text, other] of pairs) {
    if (!other || other === text || !text.trim()) continue
    if (!/\{\w+\}/.test(text)) {
      if (!exact.has(text)) exact.set(text, other)
      continue
    }
    const names = []
    const pattern = escape(text).replace(/\\\{(\w+)\\\}/g, (m, name) => {
      names.push(name)
      // A count or a date part is a number. Anything else is a few words,
      // so that "{n} of {count}" can never swallow a sentence with "of" in
      // it.
      return NUMERIC.has(name) ? '(\\d[\\d.,]*)' : '(\\S+(?: \\S+){0,3}?)'
    })
    patterns.push({ re: new RegExp(`^${pattern}$`), names, other })
  }
  const one = (text) => {
    if (exact.has(text)) return exact.get(text)
    for (const { re, names, other } of patterns) {
      const match = text.match(re)
      if (!match) continue
      return names.reduce(
        (out, name, i) => out.replace(`{${name}}`, () => match[i + 1]),
        other
      )
    }
    return null
  }
  return (text) => {
    const core = String(text || '').trim()
    if (!core) return null
    // A template's line breaks render as spaces.
    const flat = core.replace(/\s+/g, ' ')
    // A message can have ' · ' in it, so the whole text is tried first.
    const whole = one(flat)
    if (whole !== null) return String(text).replace(core, () => whole)
    const parts = flat.split(' · ')
    const done = parts.map((part) => one(part))
    if (done.every((part) => part === null)) return null
    const translated = done.map((part, i) => part ?? parts[i]).join(' · ')
    return String(text).replace(core, () => translated)
  }
}

const PLACEHOLDER = /\{(\w+)\}/
const squash = (text) => text.replace(/\s+/g, ' ').trim()

/**
 * Strings with values in them, such as a sentence with `<code>` in the
 * middle, as the text between the values. Given that text as an element
 * holds it, one piece per gap between its child elements, it answers the
 * same pieces in the other language, or null. A message whose values change
 * places in the other language is left alone, since the elements would
 * have to move.
 */
export const templateMap = (from, to) => {
  const source = flatten(from)
  const target = flatten(to)
  const byShape = new Map()
  for (const [key, text] of Object.entries(source)) {
    const other = target[key]
    if (!other || other === text || !PLACEHOLDER.test(text)) continue
    // split() with a group keeps the names at the odd places.
    const mine = text.split(PLACEHOLDER)
    const theirs = other.split(PLACEHOLDER)
    const names = (parts) => parts.filter((part, i) => i % 2)
    if (names(mine).join() !== names(theirs).join()) continue
    const shape = mine
      .filter((part, i) => !(i % 2))
      .map(squash)
      .join('\u0000')
    // Words between the values, or any row of elements would match.
    if (!/\p{L}/u.test(shape)) continue
    if (!byShape.has(shape)) {
      byShape.set(
        shape,
        theirs.filter((part, i) => !(i % 2))
      )
    }
  }
  return (pieces) => {
    if (!pieces || pieces.length < 2) return null
    return byShape.get(pieces.map(squash).join('\u0000')) || null
  }
}
