// Nuxt 2.15's own scrolling between pages, with one change: a language switch
// keeps the reader where they were, as the same page in another language.
// Nuxt copies this file into its build in place of its own, beside the
// `./utils` it imports.
import { getMatchedComponents, setScrollRestoration } from './utils'
import { languageSwitch } from '~/utils/lang'

if (process.client && 'scrollRestoration' in window.history) {
  setScrollRestoration('manual')
  // The browser restores the position on a reload or a visit from another site.
  window.addEventListener('beforeunload', () => setScrollRestoration('auto'))
  window.addEventListener('load', () => setScrollRestoration('manual'))
}

function shouldScrollToTop(route) {
  const Pages = getMatchedComponents(route)
  if (Pages.length === 1) {
    const { options = {} } = Pages[0]
    return options.scrollToTop !== false
  }
  return Pages.some(({ options }) => options && options.scrollToTop)
}

export default function (to, from, savedPosition) {
  // A falsy position keeps the current one.
  let position = false
  const isRouteChanged = to !== from

  if (languageSwitch.take(to.path)) {
    return false
  } else if (savedPosition) {
    position = savedPosition
  } else if (isRouteChanged && shouldScrollToTop(to)) {
    position = { x: 0, y: 0 }
  }

  const nuxt = window.$nuxt

  if (!isRouteChanged || (to.path === from.path && to.hash !== from.hash)) {
    nuxt.$nextTick(() => nuxt.$emit('triggerScroll'))
  }

  return new Promise((resolve) => {
    // Once the page's leave transition is done.
    nuxt.$once('triggerScroll', () => {
      if (to.hash) {
        let hash = to.hash
        if (window.CSS && window.CSS.escape) {
          hash = '#' + window.CSS.escape(hash.substr(1))
        }
        try {
          const el = document.querySelector(hash)
          if (el) {
            position = { selector: hash }
            const y = Number(
              (getComputedStyle(el)['scroll-margin-top'] || '').replace(
                'px',
                ''
              )
            )
            if (y) position.offset = { y }
          }
        } catch (e) {
          // An id the selector can't hold: the coordinates stand.
        }
      }
      resolve(position)
    })
  })
}
