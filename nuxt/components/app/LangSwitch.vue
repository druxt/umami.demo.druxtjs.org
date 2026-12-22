<template>
  <nav
    :aria-label="$t('nav.language')"
    :class="[`${block}__lang`, 'lang-switch']"
  >
    <nuxt-link
      v-for="code in codes"
      :key="code"
      :aria-current="code === current ? 'true' : null"
      :aria-label="names[code]"
      :class="[linkClass, { 'is-active': code === current }]"
      :data-region="flags[code].region"
      :hreflang="code"
      :lang="code"
      :to="path(code)"
      @click.native.capture="onSwitch(code, $event)"
    >
      <img
        v-if="flags[code].svg"
        alt=""
        class="lang-switch__flag lang-switch__flag--svg"
        height="12"
        :src="`/flags/${flags[code].region}.svg`"
        width="18"
      />
      <span
        v-else-if="!flags[code].fallback"
        aria-hidden="true"
        class="lang-switch__flag"
        >{{ flags[code].emoji }}</span
      >
      <span aria-hidden="true">{{ code.toUpperCase() }}</span>
    </nuxt-link>

    <slot name="fish" />
  </nav>
</template>

<script>
import { DEFAULT_REGION, flagFor } from '~/utils/flag.mjs'
import { LANGCODES, langSwitchMixin, languageSwitch } from '~/utils/lang'

/** Each language by its own name, which is how a visitor looks for it. */
const NAMES = { en: 'English', es: 'Español' }

/** The flags before the browser is asked: the same on the server and the client. */
const defaults = () =>
  Object.fromEntries(
    LANGCODES.map((code) => [
      code,
      flagFor(code, [`${code}-${DEFAULT_REGION[code]}`]),
    ])
  )

export default {
  // The language links: each one to that language's version of the page.
  mixins: [langSwitchMixin],

  props: {
    /** Where the switch sits, which decides its look: `header` or `drawer`. */
    placement: {
      type: String,
      default: 'header',
      validator: (value) => ['header', 'drawer'].includes(value),
    },
  },

  data: () => ({ flags: defaults() }),

  fetchKey() {
    return `lang-switch-${this.placement}`
  },

  computed: {
    block: ({ placement }) => (placement === 'drawer' ? 'drawer' : 'masthead'),
    codes: () => LANGCODES,
    linkClass: ({ placement }) =>
      placement === 'drawer' ? 'drawer__lang-btn' : 'lang-switch__link',
    names: () => NAMES,
  },

  // The visitor's own flags only once mounted, so hydration matches the page
  // the server sent.
  mounted() {
    const nav = window.navigator || {}
    const platform = (nav.userAgentData || {}).platform || nav.platform || ''
    const languages = nav.languages || [nav.language].filter(Boolean)
    let timeZone
    try {
      timeZone = Intl.DateTimeFormat().resolvedOptions().timeZone
    } catch (e) {
      // No time zone to go by: the browser's languages decide.
    }
    this.flags = Object.fromEntries(
      LANGCODES.map((code) => [
        code,
        flagFor(code, languages, {
          windows: /^win/i.test(platform),
          timeZone,
        }),
      ])
    )
  },

  methods: {
    /** The same page in another language: see plugins/lang-switch.client.js. */
    onSwitch(code, event = {}) {
      // A click that opens another tab or window leaves this page where it
      // is, so it is not a switch in place.
      const elsewhere =
        event.button > 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      if (code !== this.current && !elsewhere) {
        languageSwitch.set(this.path(code).split('#')[0])
      }
      this.$emit('switch', code)
    },
  },
}
</script>

<style lang="scss" scoped>
.lang-switch {
  align-items: center;
}

.lang-switch__link,
.drawer__lang-btn {
  gap: 0.35rem;
}

.lang-switch__flag {
  font-size: 1rem;
  letter-spacing: 0;
  line-height: 1;
}

.lang-switch__flag--svg {
  border-radius: 2px;
  box-shadow: 0 0 0 1px rgba(0, 0, 0, 0.12);
}
</style>
