<script>
/**
 * A Babelfish section for the site's own text: the strings in `locales/`
 * and Drupal's menus. Its slot gets `t`, which is `$t` in the language
 * showing, and `title(entity)`, a menu item's title in that language.
 *
 * @example
 * <AppBabel id="site:footer" tag="div" v-slot="{ t }">
 *   {{ t('site.thisDemo') }}
 * </AppBabel>
 */
export default {
  props: {
    /** The section's id, unique on the page, such as `site:footer`. */
    id: {
      type: String,
      required: true,
    },
    /** The menu this section shows, by machine name, if any. */
    menu: {
      type: String,
      default: null,
    },
    tag: {
      type: String,
      default: 'div',
    },
  },

  computed: {
    active() {
      return this.$store.getters['babel/active'](this.id)
    },
    other: ({ $store }) => $store.state.babel.other,
  },

  render(h) {
    const { active, other } = this
    // `t` and `title` read the store when they are called, not when this
    // renders: a menu item renders in its own component, which then
    // re-renders when the section shows the other language.
    const isActive = () => this.$store.getters['babel/active'](this.id)
    const t = (key, values) =>
      isActive() ? this.$t(key, other, values) : this.$t(key, values)
    const menuItems = () =>
      (this.$store.state.babel.menus || {})[this.menu] || []
    // Each language's menu is its own set of links in Umami, with their own
    // ids, so an item is matched by its place in the menu, and only when
    // both menus have the same number of items.
    const ownOrder = (id, items) => {
      const loaded = (this.$store.state.druxtMenu || {}).loaded || {}
      for (const byKey of Object.values(loaded)) {
        for (const ids of Object.values(byKey || {})) {
          if (
            Array.isArray(ids) &&
            ids.length === items.length &&
            ids.includes(id)
          ) {
            return ids
          }
        }
      }
      return []
    }
    const title = (entity) => {
      const own = ((entity || {}).attributes || {}).title
      if (!isActive()) return own
      const items = menuItems()
      const same = items.find((item) => item && item.id === entity.id)
      const placed = items[ownOrder(entity.id, items).indexOf(entity.id)]
      return (((same || placed) || {}).attributes || {}).title || own
    }
    return h(
      this.tag,
      {
        attrs: {
          'data-babel': this.id,
          'data-babel-source': 'site',
          'data-babel-active': active ? '' : undefined,
          lang: active ? other : undefined,
        },
      },
      this.$scopedSlots.default
        ? this.$scopedSlots.default({ t, title, active })
        : []
    )
  },
}
</script>
