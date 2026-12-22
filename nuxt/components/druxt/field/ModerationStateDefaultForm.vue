<template>
  <AppFormField
    :description="$t('form.moderationHint')"
    :feedback="feedback"
    :label="$t('form.moderationState')"
  >
    <div class="edit-control edit-control--readonly">
      <span>{{ state }}</span>
      <span class="edit-control__unit">{{ $t('form.workflow') }}</span>
    </div>
  </AppFormField>
</template>

<script>
import formField from '~/utils/form-field'
import { single } from '~/utils/form-widgets'

export default {
  mixins: [formField],

  computed: {
    /** The state's name in the page's language, as Drupal's workflow has it. */
    state({ value }) {
      const v = String(single(value) || 'draft')
      const key = `form.states.${v}`
      return this.$te(key)
        ? this.$t(key)
        : v.charAt(0).toUpperCase() + v.slice(1)
    },
  },
}
</script>
