<template>
  <AppFormField
    :description="$t('form.tagsHint')"
    :feedback="feedback"
    :label="label"
    :required="required"
    :target="id"
  >
    <!-- Chips for what is referenced, a search for the next one. -->
    <div
      class="edit-chips"
      :class="{ 'is-open': suggestions.length || canCreate }"
    >
      <span v-for="item of items" :key="item.id" class="edit-chips__chip">
        {{ names[item.id] || '…' }}
        <button
          class="edit-chips__remove"
          type="button"
          :aria-label="$t('form.removeThing', { name: names[item.id] || noun })"
          @click="remove(item.id)"
        >
          ×
        </button>
      </span>
      <input
        :id="id"
        v-model="query"
        autocomplete="off"
        class="edit-chips__input"
        :placeholder="$t('form.addTag', { thing: noun })"
        type="text"
        @input="search"
        @keydown.backspace="backspace"
        @keydown.enter.prevent="enter"
      />
    </div>
    <ul v-if="suggestions.length || canCreate" class="edit-chips__list">
      <li v-for="o of suggestions" :key="o.id">
        <button type="button" @click="add(o)">{{ o.attributes.name }}</button>
      </li>
      <li v-if="canCreate">
        <button class="is-create" type="button" @click="create">
          {{ $t('form.createTag', { name: query.trim() }) }}
        </button>
      </li>
    </ul>
    <p v-if="createError" class="edit-field__error">{{ createError }}</p>
  </AppFormField>
</template>

<script>
import { DrupalJsonApiParams } from 'drupal-jsonapi-params'
import formField from '~/utils/form-field'
import { langMixin } from '~/utils/lang'
import {
  matchSettings,
  referenceItems,
  referenceTypes,
  relationship,
} from '~/utils/form-widgets'

export default {
  mixins: [langMixin, formField],

  data: () => ({
    names: {},
    query: '',
    suggestions: [],
    createError: '',
  }),

  computed: {
    items: ({ value }) => referenceItems(value),
    type: ({ schema }) => referenceTypes(schema)[0],
    noun: ({ label }) => label.toLowerCase().replace(/s$/, ''),
    autoCreate: ({ schema }) =>
      !!((schema.settings.config || {}).handler_settings || {}).auto_create,
    canCreate() {
      const q = this.query.trim().toLowerCase()
      return (
        this.autoCreate &&
        q.length > 1 &&
        !this.suggestions.some((o) => o.attributes.name.toLowerCase() === q) &&
        !Object.values(this.names).some((n) => (n || '').toLowerCase() === q)
      )
    },
  },

  watch: {
    /** A language switch keeps the widget: its names are fetched again. */
    lang() {
      this.names = {}
      this.loadNames()
    },

    /** The form hands the value over after the widget exists on a static
        page, so the names load whenever the items change. */
    items: {
      immediate: true,
      handler() {
        this.loadNames()
      },
    },
  },

  methods: {
    /** The name of each referenced term the widget does not know yet. */
    async loadNames() {
      const missing = this.items.filter((ref) => !(ref.id in this.names))
      if (!missing.length) return
      const found = await Promise.all(
        missing.map((ref) =>
          this.$store
            .dispatch('druxt/getResource', {
              type: ref.type,
              id: ref.id,
              prefix: this.prefix,
              query: { [`fields[${ref.type}]`]: 'name' },
            })
            .then(
              (r) => [ref.id, (((r || {}).data || {}).attributes || {}).name],
              () => [ref.id, null]
            )
        )
      )
      this.names = { ...this.names, ...Object.fromEntries(found) }
    },

    /** The vocabulary, filtered the way the field is configured to match. */
    async search() {
      const q = this.query.trim()
      if (q.length < 2 || !this.type) {
        this.suggestions = []
        return
      }
      const { operator, limit } = matchSettings(this.schema)
      const query = new DrupalJsonApiParams()
        .addFilter('name', q, operator)
        .addPageLimit(limit)
        .addFields(this.type, ['name'])
        .addSort('name')
      try {
        const { data } =
          (await this.$druxt.getCollection(this.type, query, this.lang)) || {}
        if (this.query.trim() !== q) return
        const taken = this.items.map((o) => o.id)
        this.suggestions = (data || []).filter((o) => !taken.includes(o.id))
      } catch (e) {
        this.suggestions = []
      }
    },

    add(term) {
      this.names = { ...this.names, [term.id]: term.attributes.name }
      this.$emit(
        'input',
        relationship([...this.items, { type: term.type, id: term.id }], true)
      )
      this.query = ''
      this.suggestions = []
    },

    remove(id) {
      this.$emit(
        'input',
        relationship(
          this.items.filter((o) => o.id !== id),
          true
        )
      )
    },

    enter() {
      if (this.suggestions.length) return this.add(this.suggestions[0])
      if (this.canCreate) return this.create()
    },

    backspace() {
      if (!this.query && this.items.length) {
        this.remove(this.items[this.items.length - 1].id)
      }
    },

    /** A new term is created before the recipe is saved, and it says so. */
    async create() {
      this.createError = ''
      try {
        const created = await this.$druxt.createResource({
          type: this.type,
          attributes: { name: this.query.trim() },
        })
        const term = (created || {}).data || created
        if (!term || !term.id) throw new Error('not created')
        this.add(term)
      } catch (e) {
        this.createError = this.$t('form.createFailed', {
          name: this.query.trim(),
          things: this.label.toLowerCase(),
        })
      }
    },
  },
}
</script>
