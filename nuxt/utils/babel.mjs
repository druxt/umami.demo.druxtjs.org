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
  const own = (resource.attributes || {}).langcode
  return own === undefined || own === langcode
}

/** A schema's field labels, by field. */
export const labelsFrom = (schema) =>
  Object.fromEntries(
    ((schema || {}).fields || [])
      .filter((field) => (field.label || {}).text)
      .map((field) => [field.id, field.label.text])
  )

/**
 * Runs a task for the page showing, and reports it stale when the page has
 * changed by the time it finishes.
 */
export const runUnlessStale = async (getPath, task) => {
  const path = getPath()
  const value = await task()
  return getPath() === path ? { stale: false, value } : { stale: true }
}
