<template>
  <div class="babelfish">
    <!-- On a phone the header has no room for the fish, so it floats. -->
    <AppBabelfishButton class="d-md-none" floating />

    <div
      v-if="on && touch"
      class="babelfish-pill"
      data-babel-control
      role="status"
    >
      <span>{{ $t('babel.pill') }}</span>
      <button type="button" @click="$store.dispatch('babel/toggle', false)">
        {{ $t('babel.off') }}
      </button>
    </div>

    <!-- What the fish shows, for a screen reader. -->
    <p aria-live="polite" class="sr-only">{{ announcement }}</p>
  </div>
</template>

<script>
/**
 * The Babelfish's page-wide parts: the phone's floating button, the pill
 * that says it is on, and the live region.
 */
export default {
  data: () => ({ touch: false }),

  computed: {
    on: ({ $store }) => $store.state.babel.on,

    /**
     * The other language's name, once a section shows in it, and that some
     * of it is missing, which the button shows only as a dot.
     */
    announcement() {
      const { on, hover, marked, other, status } = this.$store.state.babel
      if (!on) return ''
      const lang = this.$t(`lang.${other}`)
      const parts = []
      if (hover || Object.keys(marked).length) {
        parts.push(this.$t('babel.showing', { lang }))
      }
      if (status === 'partial') parts.push(this.$t('babel.partial', { lang }))
      return parts.join('. ')
    },
  },

  mounted() {
    this.touch = !window.matchMedia('(pointer: fine)').matches
  },
}
</script>

<style lang="scss">
.babelfish-pill {
  align-items: center;
  background: #241f1a;
  border-radius: 999px;
  bottom: 1.25rem;
  box-shadow: 0 4px 16px rgb(36 31 26 / 25%);
  color: #fdfbf7;
  display: flex;
  font-size: 0.875rem;
  gap: 0.75rem;
  left: 1rem;
  padding: 0.5rem 0.5rem 0.5rem 1rem;
  position: fixed;
  right: 4.75rem;
  z-index: 1030;

  button {
    background: #fdfbf7;
    border: 0;
    border-radius: 999px;
    color: #241f1a;
    font-weight: 600;
    margin-left: auto;
    padding: 0.25rem 0.75rem;
  }
}
</style>
