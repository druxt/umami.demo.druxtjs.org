import { stringMap, templateMap } from '~/utils/babel.mjs'
import { langcodeOf } from '~/utils/lang'

/**
 * The Babelfish's hands: what the pointer is over, what a tap marks, the
 * fish cursor, and a fresh start on each page.
 *
 * A section is any element with `data-babel`, set by the templates through
 * the `babel` mixins and the AppBabel component, and its own templates
 * render it in the other language. Anything else with text, such as a card,
 * a button or a label, is peeked at here: its text is swapped for the other
 * language's, found by its text in the site's strings or in the entities
 * the fish has fetched, and put back after.
 *
 * With the fish on, a screen with a pointer shows what is under it in the
 * other language; a touch screen shows what is tapped until it is tapped
 * again. A tap with the fish on only translates: a link does not navigate.
 */

/** What a peek takes in: the element a visitor sees as one thing. */
const PEEK_TARGETS =
  'a, button, label, summary, h1, h2, h3, h4, h5, h6, p, li, dt, dd, th, td'

/**
 * An entity's text worth matching, by where it sits: its strings at any
 * depth, such as a view's header deep in its display options, with any
 * HTML taken off, as the page shows it.
 */
const textsOf = (value, path = '', out = {}, depth = 0) => {
  if (typeof value === 'string') {
    const text = value.includes('<')
      ? value
          .replace(/<[^>]+>/g, ' ')
          .replace(/\s+/g, ' ')
          .trim()
      : value.trim()
    if (text.length > 1) out[path] = text
  } else if (value && typeof value === 'object' && depth < 8) {
    for (const [key, item] of Object.entries(value)) {
      textsOf(item, `${path}.${key}`, out, depth + 1)
    }
  }
  return out
}

export default ({ app, store }) => {
  const babel = () => store.state.babel
  const sectionOf = (target) =>
    target && target.closest ? target.closest('[data-babel]') : null
  // The fish's own controls stay controls.
  const isControl = (target) =>
    !!(target && target.closest && target.closest('[data-babel-control]'))
  const fine = () => window.matchMedia('(pointer: fine)').matches

  // --- peeks ----------------------------------------------------------------

  const maps = {}
  /** The site's strings, from the page's language to the other. */
  const strings = (from, to) => {
    const key = `${from}>${to}`
    const messages = (app.i18n || {}).messages || {}
    if (!maps[key] && messages[from] && messages[to]) {
      maps[key] = stringMap(messages[from], messages[to])
    }
    return maps[key] || (() => null)
  }

  /** The site's strings with values in them, such as markup, likewise. */
  const templates = (from, to) => {
    const key = `${from}>${to}~`
    const messages = (app.i18n || {}).messages || {}
    if (!maps[key] && messages[from] && messages[to]) {
      maps[key] = templateMap(messages[from], messages[to])
    }
    return maps[key] || (() => null)
  }

  /**
   * An element's text between its child elements, such as a sentence with
   * `<code>` in it, and that text in the other language: one run of text
   * nodes and one answer per gap, or null when it is no such sentence.
   */
  const sentenceOf = (el) => {
    if (!el || ![...el.childNodes].some((node) => node.nodeType === 1)) {
      return null
    }
    const runs = [[]]
    for (const node of el.childNodes) {
      if (node.nodeType === 1) runs.push([])
      else if (node.nodeType === 3) runs[runs.length - 1].push(node)
    }
    const from = langcodeOf(app.router.currentRoute.path)
    const answer = templates(
      from,
      babel().other
    )(runs.map((run) => run.map((node) => node.nodeValue).join('')))
    // A gap with no text node has nowhere to put its text.
    if (!answer || runs.some((run, i) => !run.length && answer[i].trim())) {
      return null
    }
    return { runs, answer }
  }

  /** The fetched entities' text, from the page's language to the other. */
  const entityTexts = () => {
    const out = new Map()
    const { entities, own } = babel()
    for (const [key, other] of Object.entries(entities)) {
      const theirs = textsOf(other.attributes)
      const mine = textsOf((own[key] || {}).attributes)
      for (const [field, text] of Object.entries(mine)) {
        if (theirs[field] && theirs[field] !== text)
          out.set(text, theirs[field])
      }
    }
    return out
  }

  /** What a piece of text is in the other language, or null. */
  const translator = () => {
    const from = langcodeOf(app.router.currentRoute.path)
    const site = strings(from, babel().other)
    const drupal = entityTexts()
    return (text) => {
      const core = text.trim()
      if (drupal.has(core)) return text.replace(core, () => drupal.get(core))
      return site(text)
    }
  }

  // The element peeked at now, and its text as it was.
  let peeked = null
  const peekOf = (target) => {
    if (
      !target ||
      !target.closest ||
      sectionOf(target) ||
      isControl(target) ||
      // The editor's text is the editor's: it would redraw over a peek.
      target.closest('[contenteditable="true"]')
    ) {
      return null
    }
    // A field shows its placeholder.
    if (target.placeholder) return target
    // A sentence with markup in it turns over whole, from any part of it.
    for (let el = target, up = 0; el && up < 3; el = el.parentElement, up++) {
      if (sectionOf(el) || el === document.body) break
      if (sentenceOf(el)) return el
    }
    // A link or a button is one thing, such as a whole card. Otherwise the
    // element under the pointer, when it holds text of its own, such as a
    // label or a kicker, or the paragraph or heading around it.
    const own = [...target.childNodes].some(
      (node) => node.nodeType === 3 && node.nodeValue.trim()
    )
    return (
      target.closest('a, button') ||
      (own ? target : null) ||
      target.closest(PEEK_TARGETS)
    )
  }

  // On a touch screen a tap in a form, or on a disclosure, stays the
  // editor's: the fish only peeks at those under a pointer.
  const keepsTaps = (target) =>
    !!(
      target &&
      target.closest &&
      target.closest('form, summary, input, select, textarea, label')
    )
  const restore = () => {
    if (!peeked) return
    for (const [node, { was, now }] of peeked.texts) {
      // Left alone if Vue has written it since.
      if (node.nodeValue === now) node.nodeValue = was
    }
    const { placeholder } = peeked
    if (placeholder && peeked.el.placeholder === placeholder.now) {
      peeked.el.placeholder = placeholder.was
    }
    peeked.el.style.fontSize = peeked.font
    peeked.el.removeAttribute('data-babel-peek')
    peeked.el.removeAttribute('lang')
    if (peeked.lang !== null) peeked.el.setAttribute('lang', peeked.lang)
    peeked = null
  }
  const peek = (el) => {
    if (peeked && peeked.el === el) return true
    restore()
    if (!el) return false
    const tr = translator()
    const texts = new Map()
    const sentence = sentenceOf(el)
    if (sentence) {
      sentence.runs.forEach((run, i) => {
        run.forEach((node, j) => {
          const now = j ? '' : sentence.answer[i]
          if (now !== node.nodeValue) {
            texts.set(node, { was: node.nodeValue, now })
          }
        })
      })
    }
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT)
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      if (texts.has(node)) continue
      const now = tr(node.nodeValue)
      if (now && now !== node.nodeValue) {
        texts.set(node, { was: node.nodeValue, now })
      }
    }
    const placeholder = el.placeholder
      ? { was: el.placeholder, now: tr(el.placeholder) }
      : null
    if (placeholder && !placeholder.now) placeholder.now = placeholder.was
    if (!texts.size && !(placeholder && placeholder.now !== placeholder.was)) {
      return false
    }
    const tall = el.getBoundingClientRect().height
    for (const [node, { now }] of texts) node.nodeValue = now
    if (placeholder) el.placeholder = placeholder.now
    peeked = {
      el,
      texts,
      placeholder,
      lang: el.getAttribute('lang'),
      font: el.style.fontSize,
    }
    // Longer text keeps the box it had, such as a banner's height, by
    // setting a little smaller, down to four fifths.
    const size = parseFloat(getComputedStyle(el).fontSize)
    for (let scale = 0.95; scale >= 0.8; scale -= 0.05) {
      if (el.getBoundingClientRect().height <= tall + 1) break
      el.style.fontSize = `${size * scale}px`
    }
    el.setAttribute('data-babel-peek', '')
    el.setAttribute('lang', babel().other)
    return true
  }

  document.addEventListener('pointerover', (event) => {
    if (!babel().on || event.pointerType === 'touch' || !fine()) return
    const section = sectionOf(event.target)
    const id = section ? section.dataset.babel : null
    if (babel().hover !== id) store.commit('babel/setHover', id)
    peek(peekOf(event.target))
  })

  // A tap sends pointer events too; a peek made by a tap stays until the
  // next tap.
  document.documentElement.addEventListener('pointerleave', (event) => {
    if (event.pointerType === 'touch') return
    if (babel().hover) store.commit('babel/setHover', null)
    restore()
  })

  // Capturing, so the tap is the fish's before a link or a button sees it.
  document.addEventListener(
    'click',
    (event) => {
      if (!babel().on || fine() || isControl(event.target)) return
      if (keepsTaps(event.target)) return
      // The first tap on a link shows it in the other language and the
      // second follows it.
      const link = event.target.closest('a[href]')
      const section = sectionOf(event.target)
      if (section && link && babel().marked[section.dataset.babel]) return
      // One thing at a time: a tap on something new puts the last back,
      // and a tap on nothing to translate puts everything back.
      const unmarkOthers = (keep) => {
        for (const id of Object.keys(babel().marked)) {
          if (id !== keep) store.commit('babel/unmark', id)
        }
      }
      if (section) {
        event.preventDefault()
        event.stopPropagation()
        const id = section.dataset.babel
        restore()
        unmarkOthers(id)
        store.dispatch('babel/flip', id)
        return
      }
      // A second tap on what is peeked at turns it back, or, on a link,
      // follows it.
      const el = peekOf(event.target)
      if (peeked && peeked.el === el && link) return
      unmarkOthers(null)
      if (peeked && peeked.el === el) {
        event.preventDefault()
        event.stopPropagation()
        restore()
      } else if (peek(el)) {
        event.preventDefault()
        event.stopPropagation()
      } else {
        restore()
      }
    },
    true
  )

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && babel().on)
      store.dispatch('babel/toggle', false)
  })

  // The cursor and the status, on the document, for the styles and the tests.
  store.watch(
    (state) => [state.babel.on, state.babel.status],
    ([on, status]) => {
      if (!on) restore()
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
  store.watch((state) => Object.keys(state.babel.registry).join(), prepareSoon)

  // A new page starts with nothing marked, and the fish, if on, fetches it.
  app.router.afterEach((to, from) => {
    if (to.path === from.path) return
    restore()
    store.commit('babel/reset')
    prepareSoon()
  })
}
