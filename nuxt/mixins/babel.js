import { sectionId } from '~/utils/babel.mjs'

/**
 * The Babelfish in Umami's Druxt templates: a section is one field of one
 * entity, shown in the other language while the fish is over it (or it has
 * been tapped). The page in the other language is in the `babel` store.
 */

/** The JSON:API value of a field on a resource: an attribute or a relationship. */
const fieldOf = (resource, field) => {
  const { attributes = {}, relationships = {} } = resource || {}
  if (field in attributes) return attributes[field]
  if (field in relationships) return relationships[field]
  return undefined
}

/** The attributes that make an element a section, for v-bind. */
const sectionAttrs = (vm, id, active, missing) => {
  if (!id) return {}
  const { other } = vm.$store.state.babel
  return {
    'data-babel': id,
    'data-babel-source': 'drupal',
    'data-babel-active': active ? '' : undefined,
    'data-babel-missing':
      active && missing
        ? vm.$t('babel.missing', { lang: vm.$t(`lang.${other}`) })
        : undefined,
    lang: active && !missing ? other : undefined,
  }
}

/**
 * For an entity template: `babelText('title')` reads a field in the language
 * showing for it, and `babelSection('title')` marks the element holding it.
 * Expects `entity` (DruxtEntityMixin).
 */
/**
 * Keeps the entities a component shows registered with the Babelfish, which
 * fetches each in the other language while the fish is on. A component sets
 * `babelEntities` to a list of `{ type, id, mode }`; the list can change.
 */
export const babelRegistry = {
  watch: {
    babelEntities(list) {
      this.babelHold(list)
    },
  },

  mounted() {
    this.babelHold(this.babelEntities)
  },

  beforeDestroy() {
    this.babelHold([])
  },

  methods: {
    babelHold(list) {
      const keyOf = ({ type, id }) => `${type}:${id}`
      const next = (list || []).filter((e) => e && e.type && e.id)
      const held = this.babelHeld || []
      const nextKeys = new Set(next.map(keyOf))
      const heldKeys = new Set(held.map(keyOf))
      for (const e of held) {
        if (!nextKeys.has(keyOf(e))) this.$store.commit('babel/unregister', e)
      }
      for (const e of next) {
        if (!heldKeys.has(keyOf(e))) this.$store.commit('babel/register', e)
      }
      this.babelHeld = next
    },
  },
}

export const babelEntity = {
  mixins: [babelRegistry],

  computed: {
    /**
     * The entity, and any entity it references through the fields named in
     * the component's `babelRelationships` option, such as a card's category.
     */
    babelEntities() {
      const { type, id, relationships = {} } = this.entity || {}
      const list = [{ type, id, mode: this.mode }]
      for (const field of this.$options.babelRelationships || []) {
        const data = (relationships[field] || {}).data
        for (const ref of Array.isArray(data) ? data : data ? [data] : []) {
          list.push({ type: ref.type, id: ref.id })
        }
      }
      return list
    },
  },

  methods: {
    babelId(field) {
      const { type, id } = this.entity || {}
      return type && id ? sectionId(type, id, field) : null
    },

    babelShows(field) {
      const { type, id } = this.entity || {}
      return (
        this.$store.getters['babel/active'](this.babelId(field)) &&
        !this.$store.getters['babel/isMissing'](type, id)
      )
    },

    babelText(field) {
      const { type, id, attributes = {} } = this.entity || {}
      if (!this.babelShows(field)) return attributes[field]
      const value = fieldOf(
        this.$store.getters['babel/entity'](type, id),
        field
      )
      return value === undefined ? attributes[field] : value
    },

    /**
     * A field's draft changes, while it shows its own language. A draft is
     * in the page's language, so it marks nothing on a translation.
     */
    babelDiff(field) {
      if (this.babelShows(field) || !this.fieldDiff) return null
      return this.fieldDiff(field)
    },

    /** A field's label from Drupal, in the other language while it shows. */
    babelLabel(field, fallback) {
      if (!this.babelShows(field)) return fallback
      const { type } = this.entity || {}
      return (
        this.$store.getters['babel/label'](type, this.mode, field) || fallback
      )
    },

    /** One of the site's strings, in the language showing for a field. */
    babelT(field, key, values) {
      return this.babelShows(field)
        ? this.$t(key, this.$store.state.babel.other, values)
        : this.$t(key, values)
    },

    babelSection(field) {
      const { type, id } = this.entity || {}
      const sid = this.babelId(field)
      return sectionAttrs(
        this,
        sid,
        this.$store.getters['babel/active'](sid),
        this.$store.getters['babel/isMissing'](type, id)
      )
    },
  },
}

/**
 * For a field wrapper, after DruxtFieldMixin: `items` answers in the other
 * language while the field's section shows, so a wrapper that reads `items`
 * swaps with no change to its template. `babelModel` is the same for one
 * that reads `model`. The field's own `model` is never written, so nothing
 * reaches the entity or an edit form.
 */
export const babelField = {
  computed: {
    babelOwner() {
      for (let vm = this.$parent; vm; vm = vm.$parent) {
        const { type, id } = vm.entity || {}
        if (type && id) return { type, id, mode: vm.mode }
      }
      return null
    },

    babelId: ({ babelOwner, schema }) =>
      babelOwner && schema
        ? sectionId(babelOwner.type, babelOwner.id, schema.id)
        : null,

    /** Only a field on show is a section: a form's field is for editing. */
    babelIsView: ({ schema }) =>
      ((schema || {}).config || {}).schemaType === 'view',

    babelActive() {
      return (
        this.babelIsView && this.$store.getters['babel/active'](this.babelId)
      )
    },

    babelMissing() {
      const { type, id } = this.babelOwner || {}
      return this.$store.getters['babel/isMissing'](type, id)
    },

    /**
     * Which language the field shows, as a key: an element marked with
     * v-diff is built again when the language changes, rather than have the
     * directive put back the other language's markup.
     */
    babelShowing() {
      return this.babelActive && !this.babelMissing ? 'other' : 'own'
    },

    babelModel() {
      if (!this.babelActive || this.babelMissing) return this.model
      const { type, id } = this.babelOwner
      const value = fieldOf(
        this.$store.getters['babel/entity'](type, id),
        this.schema.id
      )
      return value === undefined ? this.model : value
    },

    babelLabel() {
      const fallback = ((this.schema || {}).label || {}).text
      if (!this.babelActive || this.babelMissing) return fallback
      const { type, mode } = this.babelOwner
      return (
        this.$store.getters['babel/label'](type, mode, this.schema.id) ||
        fallback
      )
    },

    babelAttrs() {
      if (!this.babelIsView) return {}
      return sectionAttrs(
        this,
        this.babelId,
        this.babelActive,
        this.babelMissing
      )
    },

    // DruxtFieldMixin's own, reading babelModel in place of model.
    items: ({ babelModel: model, relationship, schema }) => {
      if (typeof model === 'undefined' || model === null) return []
      if (relationship) {
        const items = Array.isArray(model.data)
          ? [...model.data]
          : [{ ...model.data }]
        return items.map((item) => ({
          type: item.type || (item.data || {}).type,
          uuid: item.id || (item.data || {}).id,
          mode: ((schema.settings || {}).display || {}).view_mode || 'default',
        }))
      }
      return Array.isArray(model) ? [...model] : [model]
    },
  },

  methods: {
    /**
     * The field's draft changes, while it shows its own language. A draft
     * is in the page's language, so it marks nothing on a translation.
     */
    babelDiff(name) {
      if (this.babelShowing === 'other' || !this.textDiff) {
        return null
      }
      return this.textDiff(name)
    },
  },

  mounted() {
    if (!this.babelIsView) return
    // What this section shows, kept to let go of it again.
    this.babelRegistered = []
    if (this.babelOwner) this.babelRegistered.push(this.babelOwner)
    // A referenced entity, such as a tag, has its own name to translate.
    if (this.relationship) {
      for (const { type, uuid } of this.items) {
        this.babelRegistered.push({ type, id: uuid })
      }
    }
    for (const entity of this.babelRegistered) {
      this.$store.commit('babel/register', entity)
    }
  },

  beforeDestroy() {
    for (const entity of this.babelRegistered || []) {
      this.$store.commit('babel/unregister', entity)
    }
  },
}
