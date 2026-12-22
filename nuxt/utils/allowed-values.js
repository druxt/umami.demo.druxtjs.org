import { DrupalJsonApiParams } from 'drupal-jsonapi-params'
import { langMixin } from '~/utils/lang'

const TYPE = 'field_storage_config--field_storage_config'

/**
 * A list field's allowed values in the page's language. Druxt's schema
 * translates a field's label and description but keeps its allowed values
 * in the default language, so the widget reads them from Drupal's field
 * storage config under the page's prefix, where Drupal serves the
 * translation. `allowedLabel(option)` gives an option's label in that
 * language, or its own label until the translation arrives.
 */
export default {
  mixins: [langMixin],

  data: () => ({ allowedLabels: {} }),

  watch: {
    lang: {
      immediate: true,
      handler() {
        this.loadAllowedLabels()
      },
    },
  },

  methods: {
    allowedLabel(option) {
      return this.allowedLabels[option.value] || option.label
    },

    async loadAllowedLabels() {
      const lang = this.lang
      const field = (this.schema || {}).id
      this.allowedLabels = {}
      if (!process.client || lang === 'en' || !field) return
      const query = new DrupalJsonApiParams()
        .addFilter('field_name', field)
        .addFields(TYPE, ['settings'])
      try {
        const { data } =
          (await this.$druxt.getCollection(TYPE, query, lang)) || {}
        if (this.lang !== lang) return
        const settings = (((data || [])[0] || {}).attributes || {}).settings
        const allowed = (settings || {}).allowed_values || {}
        // JSON:API serves the values keyed by value; a list of pairs is the
        // config's own shape, kept in case a site serves that instead.
        this.allowedLabels = Array.isArray(allowed)
          ? Object.fromEntries(
              allowed.map(({ value, label }) => [value, label])
            )
          : allowed
      } catch (e) {
        this.allowedLabels = {}
      }
    },
  },
}
