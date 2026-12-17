/**
 * The Babelfish's hands: what the pointer is over, what a tap marks, the
 * fish cursor, and a fresh start on each page.
 *
 * A section is any element with `data-babel`, set by the templates through
 * the `babel` mixins and the AppBabel component. With the fish on, a screen
 * with a pointer shows the section under it in the other language; a touch
 * screen shows a tapped section until it is tapped again. A tap with the
 * fish on only translates: a link inside a section does not navigate.
 */
export default ({ app, store }) => {
  const babel = () => store.state.babel
  const sectionOf = (target) =>
    target && target.closest ? target.closest('[data-babel]') : null
  // The fish's own controls stay controls.
  const isControl = (target) =>
    !!(target && target.closest && target.closest('[data-babel-control]'))
  const fine = () => window.matchMedia('(pointer: fine)').matches

  document.addEventListener('pointerover', (event) => {
    if (!babel().on || event.pointerType === 'touch' || !fine()) return
    const section = sectionOf(event.target)
    const id = section ? section.dataset.babel : null
    if (babel().hover !== id) store.commit('babel/setHover', id)
  })

  document.documentElement.addEventListener('pointerleave', () => {
    if (babel().hover) store.commit('babel/setHover', null)
  })

  // Capturing, so the tap is the fish's before a link or a button sees it.
  document.addEventListener(
    'click',
    (event) => {
      if (!babel().on || fine() || isControl(event.target)) return
      const section = sectionOf(event.target)
      if (!section) return
      event.preventDefault()
      event.stopPropagation()
      store.dispatch('babel/flip', section.dataset.babel)
    },
    true
  )

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && babel().on) store.dispatch('babel/toggle', false)
  })

  // The cursor and the status, on the document, for the styles and the tests.
  store.watch(
    (state) => [state.babel.on, state.babel.status],
    ([on, status]) => {
      document.body.classList.toggle('is-babelfish', on)
      document.documentElement.dataset.babelStatus = on ? status : 'off'
    },
    { immediate: true }
  )

  // While the fish is on, whatever renders later, such as a block that
  // fetches its own content, is fetched too, a moment after it appears.
  let timer = null
  const prepareSoon = () => {
    clearTimeout(timer)
    timer = setTimeout(() => {
      if (babel().on) store.dispatch('babel/prepare')
    }, 100)
  }
  store.watch((state) => Object.keys(state.babel.registry).length, prepareSoon)

  // A new page starts with nothing marked, and the fish, if on, fetches it.
  app.router.afterEach((to, from) => {
    if (to.path === from.path) return
    store.commit('babel/reset')
    prepareSoon()
  })
}
