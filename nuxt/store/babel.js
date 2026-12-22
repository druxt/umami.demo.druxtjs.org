import { del, set } from 'vue'
import {
  freshFor,
  isTranslation,
  labelsFrom,
  otherLang,
} from '~/utils/babel.mjs'
import { langcodeOf } from '~/utils/lang'

/**
 * The page in the other language, for the Babelfish and the language switch.
 *
 * Turning the fish on fetches, once, every entity on the page in the other
 * language, their field labels and the menus, through Druxt's own store
 * actions, so each is cached as Druxt caches it. A section then swaps
 * without a request.
 */

/** The menus the page shows, by machine name. */
const MENUS = ['main', 'footer']

/** An entity, by its JSON:API type and id. */
const keyOf = (type, id) => `${type}:${id}`

// The newest prepare(), counted on the client, where it runs.
let preparing = 0

export const state = () => ({
  on: false,
  other: 'es',
  status: 'idle',
  path: null,
  // Moves on with every page, so an answer for a page that has gone, even
  // one at the same path, is never kept.
  page: 0,
  // The section under the pointer, on a screen with one.
  hover: null,
  // Every entity a mounted section shows, by how many sections show it, so
  // prepare() knows what to fetch. A section outside the page, such as a
  // footer block, stays registered from one page to the next.
  registry: {},
  entities: {},
  // The same entities in the page's own language, which the fish matches
  // the text on the page against.
  own: {},
  labels: {},
  menus: {},
  marked: {},
  missing: {},
})

export const getters = {
  /** Whether a section shows in the other language now. */
  active: (state) => (id) =>
    state.on && !!id && (state.hover === id || !!state.marked[id]),

  /** The translated resource for an entity, or undefined until it has one. */
  entity: (state) => (type, id) => state.entities[keyOf(type, id)],

  /** Whether an entity has no translation into the other language. */
  isMissing: (state) => (type, id) => !!state.missing[keyOf(type, id)],

  /** A field's label in the other language. */
  label: (state) => (type, mode, field) =>
    (state.labels[`${type}--${mode}`] || {})[field] ||
    (state.labels[`${type}--default`] || {})[field],
}

export const mutations = {
  setOn(state, on) {
    state.on = on
    if (!on) {
      state.marked = {}
      state.hover = null
    }
  },

  setHover(state, id) {
    state.hover = id || null
  },

  setStatus(state, { status, path, other }) {
    state.status = status
    if (path !== undefined) state.path = path
    if (other !== undefined) state.other = other
  },

  /**
   * An entity a section shows. `mode` is the display it renders in, whose
   * field labels the fish fetches too; without one, such as for a view's
   * config or a term named in a card, only the entity is fetched.
   */
  register(state, { type, id, mode = null }) {
    if (!type || !id) return
    const key = keyOf(type, id)
    const held = state.registry[key]
    set(state.registry, key, {
      type,
      id,
      mode: (held && held.mode) || mode,
      count: ((held || {}).count || 0) + 1,
    })
  },

  unregister(state, { type, id }) {
    const key = keyOf(type, id)
    const held = state.registry[key]
    if (!held) return
    if (held.count > 1)
      set(state.registry, key, { ...held, count: held.count - 1 })
    else del(state.registry, key)
  },

  addEntity(state, { type, id, resource, missing }) {
    const key = keyOf(type, id)
    if (missing) set(state.missing, key, true)
    else set(state.entities, key, resource)
  },

  addOwn(state, { type, id, resource }) {
    set(state.own, keyOf(type, id), resource)
  },

  addLabels(state, { key, labels }) {
    set(state.labels, key, labels)
  },

  addMenu(state, { name, items }) {
    set(state.menus, name, items)
  },

  mark(state, id) {
    set(state.marked, id, true)
  },

  unmark(state, id) {
    del(state.marked, id)
  },

  /**
   * A new page: nothing fetched or marked yet. The fish stays as it was, and
   * so do the sections still mounted, which unregister themselves as they go.
   */
  reset(state) {
    state.status = 'idle'
    state.path = null
    state.page += 1
    state.entities = {}
    state.own = {}
    state.labels = {}
    state.menus = {}
    state.marked = {}
    state.missing = {}
    state.hover = null
  },
}

export const actions = {
  async toggle({ commit, dispatch, state }, on = !state.on) {
    commit('setOn', on)
    if (on) await dispatch('prepare')
  },

  /**
   * Puts another language's version of a page in Druxt's stores before the
   * navigation to it: its route, and its entity in full. The page then
   * renders from the store, as the one it replaces did, with nothing to wait
   * for. A full fetch serves any narrower query the entity makes after. A
   * switch made while editing fetches the form's display in that language as
   * well, so the form builds at once.
   *
   * @param {(string|{path: string, edit: boolean})} target - The path, or
   *   the path and whether the edit form is open.
   */
  async prefill({ dispatch }, target) {
    const { path, edit = false } =
      typeof target === 'string' ? { path: target } : target
    const route = await dispatch('druxtRouter/getRoute', path, { root: true })
    const { type, uuid } = (route || {}).props || {}
    if (!(route || {}).entity || !type || !uuid) return
    const langcode = langcodeOf(path)
    await Promise.all([
      dispatch(
        'druxt/getResource',
        { type, id: uuid, prefix: langcode },
        { root: true }
      ),
      edit &&
        dispatch(
          'druxtSchema/get',
          { resourceType: type, mode: 'default', schemaType: 'form', langcode },
          { root: true }
        ),
    ])
  },

  /** A tap marks a section, or clears its mark. */
  flip({ commit, state }, id) {
    commit(state.marked[id] ? 'unmark' : 'mark', id)
  },

  /**
   * Fetches the page in the other language: every entity registered or
   * routed to, their labels, and the menus. Safe to call again: what is
   * already held is not fetched twice.
   */
  async prepare({ commit, dispatch, state, rootState }) {
    // A newer prepare() for the same page may fetch what this one doesn't,
    // so only the newest says when the page is ready.
    const run = ++preparing
    const route = this.$router.currentRoute
    const other = otherLang(langcodeOf(route.path))
    if (state.path !== route.path) commit('reset')
    commit('setStatus', { status: 'loading', path: route.path, other })
    // Each answer lands only on the page it was asked for.
    const fresh = freshFor(() => state.page)

    // The routed entity, whether or not a section has registered it yet.
    const wanted = { ...state.registry }
    const { props = {}, type: routeType } =
      (rootState.druxtRouter || {}).route || {}
    if (props.type && props.uuid && !wanted[keyOf(props.type, props.uuid)]) {
      wanted[keyOf(props.type, props.uuid)] = {
        type: props.type,
        id: props.uuid,
        // A view, such as the front page, has no display to label.
        mode: routeType === 'views' ? null : 'full',
      }
    }

    // Druxt keys the store by langcode, and maps it to the URL prefix.
    const prefix = other
    const ownPrefix = langcodeOf(route.path)
    const tasks = []
    for (const { type, id, mode } of Object.values(wanted)) {
      const key = keyOf(type, id)
      if (!state.entities[key] && !state.missing[key]) {
        tasks.push(
          dispatch(
            'druxt/getResource',
            { type, id, prefix },
            { root: true }
          ).then((resource) => {
            const data = (resource || {}).data
            if (!data) throw new Error(`No ${type} ${id} in ${other}`)
            if (!fresh()) return
            commit('addEntity', {
              type,
              id,
              resource: data,
              missing: !isTranslation(data, other),
            })
          })
        )
      }
      if (!state.own[key]) {
        tasks.push(
          dispatch(
            'druxt/getResource',
            { type, id, prefix: ownPrefix },
            { root: true }
          ).then((resource) => {
            const data = (resource || {}).data
            if (data && fresh()) commit('addOwn', { type, id, resource: data })
          })
        )
      }
      for (const display of mode ? new Set([mode, 'default']) : []) {
        const labelKey = `${type}--${display}`
        if (state.labels[labelKey]) continue
        tasks.push(
          dispatch(
            'druxtSchema/get',
            {
              resourceType: type,
              mode: display,
              schemaType: 'view',
              langcode: other,
            },
            { root: true }
          ).then(
            (schema) =>
              fresh() &&
              commit('addLabels', { key: labelKey, labels: labelsFrom(schema) })
          )
        )
      }
    }
    for (const name of MENUS) {
      if (state.menus[name]) continue
      tasks.push(
        dispatch('druxtMenu/get', { name, prefix }, { root: true }).then(
          (items) => fresh() && commit('addMenu', { name, items: items || [] })
        )
      )
    }

    const results = await Promise.allSettled(tasks)
    // The page changed while this ran: the new page's own prepare() holds
    // the store now, started by the route change.
    if (!fresh() || run !== preparing) return
    const failed = results.filter((r) => r.status === 'rejected')
    commit('setStatus', { status: failed.length ? 'partial' : 'ready' })
  },
}
