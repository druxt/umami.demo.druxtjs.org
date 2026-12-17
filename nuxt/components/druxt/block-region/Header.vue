<template>
  <div class="masthead">
    <!-- Below lg: toggle, wordmark, search on one row. The menu is a drawer
         (AppMobileDrawer), not a collapse — see REPASS.md §1. -->
    <button
      v-b-toggle.menu
      :aria-label="$t('nav.openMenu')"
      class="masthead__toggle"
      type="button"
    >
      <span class="masthead__toggle-bar" />
      <span class="masthead__toggle-bar" />
    </button>

    <!-- Branding. DruxtBlock wraps each block in a div of its own, so the
         growing element has to be this one, not the block's own class. -->
    <div class="masthead__brand-slot">
      <slot name="umami_branding" />
    </div>

    <!-- One search panel, not two: below lg this opens the drawer, which
         holds the field. The #search sidebar belongs to the desktop row. -->
    <button
      :aria-label="$t('nav.searchRecipes')"
      class="masthead__search-icon"
      type="button"
      @click="openSearch"
    >
      <BIconSearch aria-hidden="true" />
    </button>

    <!-- lg and up: the full editorial row. -->
    <div class="masthead__desktop">
      <DruxtBlockSystemMenuBlockMain />

      <div class="masthead__utils">
        <button v-b-toggle.search class="masthead__search" type="button">
          <BIconSearch aria-hidden="true" />{{ $t('nav.searchRecipes') }}
        </button>

        <AppAccountLink class="masthead__account" />

        <AppLangSwitch placement="header">
          <template #fish>
            <client-only><AppBabelfishButton /></client-only>
          </template>
        </AppLangSwitch>
      </div>
    </div>
  </div>
</template>

<script>
import { BIconSearch } from 'bootstrap-vue'

export default {
  components: { BIconSearch },

  methods: {
    /** Open the drawer on its search field. */
    openSearch() {
      this.$root.$emit('umami::search')
      this.$root.$emit('bv::toggle::collapse', 'menu')
    },
  },
}
</script>
