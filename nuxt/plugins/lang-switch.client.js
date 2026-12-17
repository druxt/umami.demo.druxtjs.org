import { languageSwitch } from '~/utils/lang'

/** The next painted frame, after Vue's own update. */
const frame = () => new Promise((resolve) => requestAnimationFrame(resolve))

/**
 * A language switch fills Druxt's stores before its navigation goes ahead,
 * so the page in the new language renders straight from them, and the
 * router keeps the scroll position (see app/router.scrollBehavior.js).
 *
 * Nuxt still replaces the page component, and between taking the old one
 * out and putting the new one in, the document is only as tall as the
 * chrome. The browser clamps the scroll position to that, so the body holds
 * its height until the new page is in. A failure to fill the store only
 * means the page fetches as it always has.
 */
export default ({ app, store }) => {
  let release = null

  app.router.beforeEach(async (to, from, next) => {
    if (languageSwitch.path === to.path) {
      const body = document.body
      const held = body.style.minHeight
      body.style.minHeight = `${document.documentElement.scrollHeight}px`
      release = () => {
        body.style.minHeight = held
        release = null
      }
      try {
        await store.dispatch('babel/prefill', to.path)
      } catch (e) {
        // The page fetches its own content, as after any navigation.
      }
    }
    next()
  })

  app.router.afterEach(async () => {
    if (!release) return
    await app.router.app.$nextTick()
    await frame()
    await frame()
    if (release) release()
  })

  // A navigation that doesn't complete lets go too.
  app.router.onError(() => release && release())
}
