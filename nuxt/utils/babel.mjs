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
 * A check that the page an answer was asked for is still showing, for each
 * answer as it arrives. `getPage` names the page: a number each new page
 * moves on, so a visit back to a path is still a new page.
 */
export const freshFor = (getPage) => {
  const page = getPage()
  return () => getPage() === page
}
