<template>
  <button
    :aria-label="$t('babel.toggle')"
    :aria-pressed="String(on)"
    class="babelfish-button"
    :class="{
      'babelfish-button--floating': floating,
      'is-loading': on && status === 'loading',
      'is-partial': on && status === 'partial',
    }"
    data-babel-control
    :title="$t('babel.toggle')"
    type="button"
    @click="toggle()"
  >
    <img alt="" height="24" src="/babelfish.svg" width="24" />
  </button>
</template>

<script>
/**
 * Turns the Babelfish on and off. It pulses while the page loads in the
 * other language, and shows a dot when some of it could not be loaded.
 */
export default {
  props: {
    /** The phone's own button, over the page's corner. */
    floating: {
      type: Boolean,
      default: false,
    },
  },

  computed: {
    on: ({ $store }) => $store.state.babel.on,
    status: ({ $store }) => $store.state.babel.status,
  },

  methods: {
    toggle() {
      this.$store.dispatch('babel/toggle')
    },
  },
}
</script>

<style lang="scss">
.babelfish-button {
  align-items: center;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 50%;
  display: inline-flex;
  height: 2.25rem;
  justify-content: center;
  padding: 0;
  position: relative;
  width: 2.25rem;

  &[aria-pressed='true'] {
    background: #fdf3d4;
    border-color: #c9a880;
  }

  &.is-loading img {
    animation: babelfish-pulse 0.9s ease-in-out infinite alternate;
  }

  &.is-partial::after {
    background: #b3261e;
    border-radius: 50%;
    content: '';
    height: 0.5rem;
    position: absolute;
    right: 0.125rem;
    top: 0.125rem;
    width: 0.5rem;
  }

  &--floating {
    background: #fdfbf7;
    border-color: #e6ddcd;
    bottom: 1rem;
    box-shadow: 0 4px 16px rgb(36 31 26 / 18%);
    height: 3rem;
    position: fixed;
    right: 1rem;
    width: 3rem;
    z-index: 1030;
  }
}

@keyframes babelfish-pulse {
  from {
    transform: scale(0.85);
  }

  to {
    transform: scale(1.1);
  }
}

@media (prefers-reduced-motion: reduce) {
  .babelfish-button.is-loading img {
    animation: none;
    opacity: 0.6;
  }
}
</style>
