<template>
  <AppFormField
    :description="description"
    :feedback="feedback"
    :label="label"
    :required="required"
    :target="id"
  >
    <!-- A multi-value string is a list: one row per item, Enter adds the next,
         the grip drags a row to its place. -->
    <template v-if="multiple">
      <draggable
        :animation="150"
        :fallback-tolerance="3"
        :force-fallback="true"
        class="edit-list"
        handle=".edit-list__grip"
        :value="items"
        @input="$emit('input', $event)"
      >
        <div v-for="(item, index) of items" :key="index" class="edit-list__row">
          <span class="edit-list__grip" aria-hidden="true">⋮⋮</span>
          <input
            :ref="`row-${index}`"
            :aria-label="`${label} ${index + 1}`"
            class="edit-list__input"
            type="text"
            :value="item"
            @input="setItem(index, $event.target.value)"
            @keydown.enter.prevent="addAfter(index)"
          />
          <button
            class="edit-list__remove"
            type="button"
            :aria-label="`Remove ${item || 'row'}`"
            @click="remove(index)"
          >
            ×
          </button>
        </div>
      </draggable>
      <button class="edit-list__add" type="button" @click="addAfter()">
        {{ $t('form.add', { thing: itemName }) }}
      </button>
    </template>

    <input
      v-else
      :id="id"
      class="edit-control"
      :class="{ 'edit-control--title': id === 'title' }"
      :maxlength="maxLength"
      :placeholder="placeholder"
      :required="required"
      type="text"
      :value="value || ''"
      @input="$emit('input', $event.target.value)"
    />
  </AppFormField>
</template>

<script>
import draggable from 'vuedraggable'
import formField from '~/utils/form-field'
import { langMixin } from '~/utils/lang'

export default {
  components: { draggable },

  mixins: [langMixin, formField],

  computed: {
    items: ({ value }) => (Array.isArray(value) ? value : value ? [value] : []),
    placeholder: ({ schema }) =>
      (schema.settings.display || {}).placeholder || '',
    maxLength: ({ schema }) =>
      (schema.settings.storage || {}).max_length || 255,
    /**
     * "an ingredient" in English, from the field's label; in Spanish the
     * bare noun reads right after its verb.
     */
    itemName: ({ label, lang }) => {
      const noun = label.toLowerCase().replace(/s$/, '')
      if (lang !== 'en') return noun
      return `${/^[aeiou]/.test(noun) ? 'an' : 'a'} ${noun}`
    },
  },

  methods: {
    setItem(index, text) {
      const items = [...this.items]
      items[index] = text
      this.$emit('input', items)
    },
    addAfter(index = this.items.length - 1) {
      const items = [...this.items]
      items.splice(index + 1, 0, '')
      this.$emit('input', items)
      this.$nextTick(() => {
        const [input] = this.$refs[`row-${index + 1}`] || []
        if (input) input.focus()
      })
    },
    remove(index) {
      this.$emit(
        'input',
        this.items.filter((_, i) => i !== index)
      )
    },
  },
}
</script>
