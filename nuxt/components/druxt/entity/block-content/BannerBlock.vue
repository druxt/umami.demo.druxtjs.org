<template>
  <div v-if="!$fetchState.pending" class="banner">
    <img
      v-if="img"
      ref="media"
      class="banner__media"
      :class="{ 'banner__media--held': held }"
      :style="held ? { width: `${held}px` } : null"
      :src="img"
      alt=""
      @load="hold"
    />
    <div class="banner__scrim" />

    <b-container>
      <div class="banner__body">
        <span class="banner__kicker">{{
          kicker || $t('home.recipeOfWeek')
        }}</span>

        <h2 class="banner__title">{{ fields.field_title.data }}</h2>

        <p class="banner__summary">{{ fields.field_summary.data }}</p>

        <div class="d-flex align-items-center flex-wrap" style="gap: 1.25rem">
          <b-button
            :to="fields.field_content_link.data.uri.replace('internal:', '')"
            variant="primary"
          >
            {{ fields.field_content_link.data.title }}
            <span class="sr-only">: {{ fields.field_title.data }}</span>
          </b-button>
        </div>
      </div>
    </b-container>
  </div>
</template>

<script>
import { DrupalJsonApiParams } from 'drupal-jsonapi-params'
import { DruxtEntityMixin } from 'druxt-entity'
import { mapActions } from 'vuex'
import { babelEntity } from '~/mixins/babel'

export default {
  mixins: [DruxtEntityMixin, babelEntity],

  props: {
    /** Editorial eyebrow above the banner title; the locale's when unset. */
    kicker: {
      type: String,
      default: null,
    },
  },

  data: () => ({
    // The image's own width while it is narrower than the banner, else 0.
    held: 0,
    img: false,
  }),

  async fetch() {
    if (!this.model.relationships.field_media_image) {
      return
    }

    const resource = await this.getResource({
      ...this.model.relationships.field_media_image.data,
      query: new DrupalJsonApiParams()
        .addInclude(['field_media_image'])
        .addFields('media--image', [])
        .addFields('file--file', ['uri']),
    })

    this.img =
      this.$config.baseUrl +
      (resource.included.find((o) => o.type === 'file--file') || {}).attributes
        .uri.url
  },

  // A generated page's image can finish loading before hydration.
  mounted() {
    if (this.$refs.media && this.$refs.media.complete) this.hold()
  },

  beforeDestroy() {
    if (this.observer) this.observer.disconnect()
  },

  methods: {
    ...mapActions({
      getResource: 'druxt/getResource',
    }),

    // Holds an image narrower than the banner at its own width (theme.scss).
    hold() {
      const media = this.$refs.media
      if (!media) return
      const fit = () => {
        this.held =
          media.naturalWidth < this.$el.clientWidth ? media.naturalWidth : 0
      }
      fit()
      if (!this.observer && window.ResizeObserver) {
        this.observer = new ResizeObserver(fit)
        this.observer.observe(this.$el)
      }
    },
  },
}
</script>

<!--
  No scoped styles. The banner's height and scrim direction live in
  assets/scss/theme.scss (.banner and its @media (max-width: 767.98px) block)
  so there is a single source of truth — the earlier scoped rule set a
  competing height at a breakpoint 0.98px away from the theme's, and neither
  matched at 767.5px.

  The old banner used background-attachment: fixed, which janks on iOS. It is a
  real <img> with a gradient scrim now, so the photograph can be object-fit
  cropped per breakpoint.
-->
