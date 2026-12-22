<template>
  <!-- Every term reference on the site resolves to this component: with no
       term view display, a card's kicker asking for a term label lands here
       too. Build the term page only for the term the router actually
       resolved; anywhere else this is a name. -->
  <span v-if="!isRoutedTerm">{{ entity.attributes.name }}</span>

  <div v-else class="term-page">
    <!-- The head band: breadcrumb, kicker, name, description and the count. -->
    <div class="term-head bleed">
      <b-container class="term-head__inner">
        <DruxtBreadcrumb />
        <span class="term-head__kicker">{{ $t('term.collection') }}</span>
        <h1
          class="term-head__title"
          v-bind="babelSection('name')"
          v-text="babelText('name')"
        />
        <!-- The description is a section of its own: the Babelfish turns
             over its markup whole, which no single text node in it holds. -->
        <!-- eslint-disable vue/no-v-html -->
        <div
          v-if="description"
          class="term-head__blurb"
          v-bind="babelSection('description')"
          v-html="description"
        />
        <!-- eslint-enable vue/no-v-html -->
        <span class="term-head__count">{{ count }}</span>
      </b-container>
    </div>

    <div v-if="entities.length" class="card-grid">
      <DruxtEntity
        v-for="item of entities"
        :key="item.id"
        mode="card"
        :type="item.type"
        :uuid="item.id"
      />
    </div>
    <p v-else-if="!$fetchState.pending" class="term-page__empty">
      {{ $t('term.empty') }}
    </p>

    <AppDruxtNote
      class="term-page__note"
      file="entity/taxonomy-term/tags/Default.vue"
      :kicker="$t('note.howThisWorks')"
      >{{ $t('note.termBody') }}</AppDruxtNote
    >
  </div>
</template>

<script>
import { DrupalJsonApiParams } from 'drupal-jsonapi-params'
import { DruxtEntityMixin } from 'druxt-entity'
import { mapActions } from 'vuex'
import { babelEntity } from '~/mixins/babel'

export default {
  mixins: [DruxtEntityMixin, babelEntity],

  data: () => ({
    entities: [],
    entityTypes: [],
    field: '',
  }),

  async fetch() {
    if (!this.isRoutedTerm) {
      return
    }
    this.entities = (
      await Promise.all(
        this.entityTypes.map(
          async (type) =>
            (
              await this.getCollection({
                type,
                query: new DrupalJsonApiParams()
                  .addFilter(`${this.field}.id`, this.entity.id, 'CONTAINS')
                  .addFields(type, []),
              })
            ).data
        )
      )
    ).flat()
  },

  computed: {
    /** True only when this term is the one the router resolved. */
    isRoutedTerm() {
      const route = this.$store.state.druxtRouter.route || {}
      return ((route.entity || {}).uuid || null) === this.entity.id
    },

    /** The description in the language showing for it, else the term's. */
    description() {
      const own = ((this.entity.attributes || {}).description || {}).processed
      const shown = (this.babelText('description') || {}).processed
      return shown || own || ''
    },

    /** "18 recipes and 4 articles", as the count line under the name. */
    count() {
      const parts = this.entityTypes
        .map((type) => ({
          label: type.split('--').pop(),
          total: this.entities.filter((entity) => entity.type === type).length,
        }))
        .filter(({ total }) => total)
        .map(({ label, total }) =>
          this.$tc(
            label === 'article' ? 'term.countArticles' : 'term.countRecipes',
            total,
            { n: total }
          )
        )
      return parts.length ? parts.join(` ${this.$t('term.and')} `) : ''
    },
  },

  methods: {
    ...mapActions({
      getCollection: 'druxt/getCollection',
    }),
  },

  druxt: {
    query: {
      fields: ['description', 'name', 'path'],
    },
  },
}
</script>
