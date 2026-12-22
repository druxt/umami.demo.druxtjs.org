<template>
  <component
    :is="wrapper.component"
    v-bind="{ ...wrapper.props, ...babelAttrs }"
  >
    <!-- Label: Above -->
    <div v-if="$scopedSlots['label-above']">
      <slot name="label-above" />
    </div>

    <!-- Label: Inline -->
    <slot v-if="$scopedSlots['label-inline']" name="label-inline" />

    <!-- Items -->
    <DruxtEntity
      v-for="item of items"
      :key="item.uuid"
      class="d-inline-block"
      v-bind="{ ...item, mode: 'label' }"
    >
      <template #default="{ entity }">
        <NuxtLink
          class="mr-1"
          :to="`${prefix}${(entity.attributes.path || {}).alias}`"
        >
          <b-badge variant="info">{{ termName(entity) }}</b-badge>
        </NuxtLink>
      </template>
    </DruxtEntity>
  </component>
</template>

<script>
import { DruxtFieldMixin } from 'druxt-entity'
import { babelField } from '~/mixins/babel'
import { langMixin } from '~/utils/lang'
import { draftDiffable } from '~/utils/draft-diff'

export default {
  mixins: [draftDiffable, langMixin, DruxtFieldMixin, babelField],

  methods: {
    /** A term's name, in the other language while this field shows it. */
    termName(entity) {
      const own = entity.attributes.name
      if (!this.babelActive) return own
      const other = this.$store.getters['babel/entity'](entity.type, entity.id)
      return ((other || {}).attributes || {}).name || own
    },
  },
}
</script>
