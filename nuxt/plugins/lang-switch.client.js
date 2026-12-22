import { languageSwitch } from '~/utils/lang'

/** The next painted frame, after Vue's own update. */
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/** The edit form. Its still copy drops the class, so this never finds it. */
const FORM = '.edit-form'

/** How many fields the edit form shows. */
const fieldCount = () =>
  document.querySelectorAll(
    ['input', 'textarea', 'select'].map((f) => `${FORM} ${f}`).join(', ')
  ).length

/**
 * Resolves once the edit form shows its fields and has stopped adding more
 * for `quiet` ms: some fields fetch their own data and come in a moment
 * after the rest. Gives up after `ms`.
 */
const formBuilt = async (ms, quiet = 150) => {
  const until = performance.now() + ms
  let count = 0
  let since = performance.now()
  while (performance.now() < until) {
    const now = fieldCount()
    if (now !== count) {
      count = now
      since = performance.now()
    } else if (count && performance.now() - since >= quiet) {
      return
    }
    await frame()
  }
}

/**
 * A still copy of the edit form, over the form's own place, while the form
 * in the other language builds underneath. The fields' values are copied
 * too, as a copy of the markup leaves them empty.
 */
const stillOf = (form) => {
  const rect = form.getBoundingClientRect()
  const still = form.cloneNode(true)
  const sources = form.querySelectorAll('input, textarea, select')
  still.querySelectorAll('input, textarea, select').forEach((field, i) => {
    const source = sources[i]
    if (!source) return
    if (field.type === 'checkbox' || field.type === 'radio') {
      field.checked = source.checked
    } else if (field.type !== 'file') {
      // A file input throws on any value but an empty one, and the copy of
      // the markup leaves it empty already.
      field.value = source.value
    }
  })
  // Nothing in the copy may share a name with the form underneath it: not
  // its ids, the labels pointing at them, or its fields' names.
  for (const el of [still, ...still.querySelectorAll('[id], [for], [name]')]) {
    el.removeAttribute('id')
    el.removeAttribute('for')
    el.removeAttribute('name')
  }
  still.classList.remove('edit-form')
  still.classList.add('edit-form-still')
  still.setAttribute('aria-hidden', 'true')
  still.setAttribute('inert', '')
  Object.assign(still.style, {
    background: getComputedStyle(document.body).backgroundColor,
    left: `${rect.left + window.scrollX}px`,
    margin: '0',
    pointerEvents: 'none',
    position: 'absolute',
    top: `${rect.top + window.scrollY}px`,
    width: `${rect.width}px`,
    zIndex: '1',
  })
  document.body.appendChild(still)
  return still
}

/**
 * A language switch fills Druxt's stores before its navigation goes ahead,
 * so the page in the new language renders straight from them, and the
 * router keeps the scroll position (see app/router.scrollBehavior.js).
 *
 * Nuxt still replaces the page component, and between taking the old one
 * out and putting the new one in, the document is only as tall as the
 * chrome. The browser clamps the scroll position to that, so the body holds
 * its height until the new page is in. The edit form builds from its own
 * fetch after that, so while it does, a still copy of the form it replaces
 * stays in its place. A failure to fill the store only means the page
 * fetches as it always has.
 */
export default ({ app, store }) => {
  // The switch in progress: what it holds, and how to let go. One at a
  // time: a second switch lets go of the first before it takes its own.
  let hold = null
  const body = document.body

  const letGo = (which = hold) => {
    if (!which || which !== hold) return
    if (which.still) which.still.remove()
    body.style.minHeight = which.minHeight
    body.style.overflowAnchor = ''
    hold = null
  }

  app.router.beforeEach(async (to, from, next) => {
    if (languageSwitch.path === to.path) {
      letGo()
      const mine = {
        path: to.path,
        minHeight: body.style.minHeight,
        still: null,
      }
      hold = mine
      body.style.minHeight = `${document.documentElement.scrollHeight}px`
      // The browser's scroll anchoring would follow whatever is left while
      // the page is swapped, such as the footer, and move the page by the
      // new content's height when it comes in.
      body.style.overflowAnchor = 'none'
      try {
        await store.dispatch('babel/prefill', {
          path: to.path,
          edit: to.hash === '#edit',
        })
      } catch (e) {
        // The page fetches its own content, as after any navigation.
      }
      // Another switch may have started while this one fetched.
      if (hold !== mine) return next(false)
      const form = to.hash === '#edit' && document.querySelector(FORM)
      if (form) mine.still = stillOf(form)
    }
    next()
  })

  app.router.afterEach(async (to) => {
    languageSwitch.switched = languageSwitch.path === to.path ? to.path : null
    const mine = hold
    if (!mine) return
    // Another navigation finished while the switch fetched. The switch
    // will not finish now, so its hold goes. A cancelled navigation never
    // reaches onError.
    if (mine.path !== to.path) return letGo(mine)
    await app.router.app.$nextTick()
    await frame()
    await frame()
    // Hold on until the new edit form is built, for a second and a half at
    // most.
    if (to.hash === '#edit') await formBuilt(1500)
    letGo(mine)
  })

  // A navigation that doesn't complete lets go too.
  app.router.onError(() => letGo())
}
