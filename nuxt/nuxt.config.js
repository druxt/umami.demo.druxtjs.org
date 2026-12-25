import storybook from './nuxt-storybook.config'
import { drupalOrigin, liveOrigin, siteOrigin } from './lib/site'

const baseUrl = process.env.BASE_URL || 'http://druxt-js-demo-umami.ddev.site'

// The Umami mock answers Drupal's APIs and nothing more: it has no admin
// screens, and none of druxt_umami's routes. scripts/dev.mjs sets this when
// it starts the mock, and everything the site leaves out there is decided
// from it in this file.
const mock = process.env.DRUXT_MOCK === '1'

// GA4 for the demo sites, as a plain gtag.js snippet: the Nuxt analytics
// modules need Universal Analytics or Nuxt 3. Lagoon types only the live
// branch as production, and the hostname check keeps its Lagoon routes out too.
const GA_MEASUREMENT_ID = 'G-FZN8SH6YQR'
const GA_HOSTNAME = 'umami.demo.druxtjs.org'
const analytics = process.env.LAGOON_ENVIRONMENT_TYPE === 'production'

// Nuxt 2's own dependencies use functions a newer Node warns about, and Nuxt
// prints each warning as an error. An online editor picks its own Node, so
// there they would be the last thing in the terminal.
if (process.versions.webcontainer) process.noDeprecation = true

export default {
  target: 'static',

  generate: {
    // The start script builds beside the served copy, then swaps it in.
    dir: process.env.GENERATE_DIR || 'dist',
    // Builds sit beside the source, so the change check skips them: one
    // counted as a source change would rebuild webpack for every content
    // change instead of only rendering the pages again.
    cache: { ignore: ['dist-*/**', 'dist/**'] },
    routes: [
      // Drupal names each language's front page /node; a visit there is a
      // page, not a client-side render.
      '/en/node',
      '/es/node',
      '/node/preview/card',
      '/node/preview/card_common',
      '/node/preview/card_common_alt',
      '/node/preview/default',
      '/node/preview/full',
      '/node/preview/rss',
      '/node/preview/teaser',
    ],
  },

  // Global page headers (https://go.nuxtjs.dev/config-head)
  head: {
    __dangerouslyDisableSanitizersByTagID: {
      fonts: ['onload'],
      'fonts-noscript': ['innerHTML'],
      ...(analytics ? { 'ga-init': ['innerHTML'] } : {}),
    },
    script: analytics
      ? [
          {
            hid: 'ga-src',
            src: `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`,
            async: true,
          },
          {
            hid: 'ga-init',
            innerHTML: `window.dataLayer=window.dataLayer||[];function gtag(){dataLayer.push(arguments);}gtag('js',new Date());if(location.hostname==='${GA_HOSTNAME}'){gtag('config','${GA_MEASUREMENT_ID}');}`,
          },
        ]
      : [],
    title: 'Umami — a decoupled food magazine, built with DruxtJS',
    meta: [
      { charset: 'utf-8' },
      { name: 'viewport', content: 'width=device-width, initial-scale=1' },
      {
        hid: 'description',
        name: 'description',
        content:
          'A demonstration food magazine: Drupal Umami content rendered by Nuxt with DruxtJS.',
      },
    ],
    noscript: [
      {
        hid: 'fonts-noscript',
        innerHTML:
          '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Archivo:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap">',
      },
    ],
    link: [
      { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
      // llms.txt discovery (https://llmstxt.org): every page points at the
      // index that covers it, and at the full text beside it. The server
      // sends the same as a Link header.
      { rel: 'describedby', type: 'text/markdown', href: '/llms.txt' },
      { rel: 'describedby', type: 'text/markdown', href: '/llms-full.txt' },
      { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
      {
        rel: 'preconnect',
        href: 'https://fonts.gstatic.com',
        crossorigin: true,
      },
      // The fonts load beside the first paint, not before it: preloaded, then
      // switched to a stylesheet once fetched. Without scripts the plain
      // link below applies.
      {
        hid: 'fonts',
        rel: 'preload',
        as: 'style',
        href: 'https://fonts.googleapis.com/css2?family=Newsreader:ital,opsz,wght@0,6..72,400;0,6..72,500;0,6..72,600;1,6..72,400&family=Archivo:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500&display=swap',
        onload: "this.onload=null;this.rel='stylesheet'",
        // Once its rel has changed the tag no longer matches its definition,
        // and vue-meta would swap in a fresh preload on every navigation,
        // dropping the fonts until it loads again.
        once: true,
      },
      {
        rel: 'stylesheet',
        href: 'https://cdn.jsdelivr.net/npm/bootstrap@4.6.0/dist/css/bootstrap.min.css',
      },
    ],
  },

  // Global CSS (https://go.nuxtjs.dev/config-css)
  // The editorial theme layer. Requires `sass` + `sass-loader` as devDeps.
  css: ['~/assets/scss/theme.scss'],

  // No wait between pages. Nuxt's default `out-in` takes the old page out a
  // frame before the new one goes in: with no transition styles to show,
  // that frame was a blank page, and the browser pulled the scroll position
  // up to the shortened document. The new page now replaces the old in one
  // update.
  pageTransition: { name: 'page', mode: '' },

  // Plugins to run before rendering page (https://go.nuxtjs.dev/config-plugins)
  plugins: [
    // First, so it sees every error that follows.
    { src: '~/plugins/error-log.client.js' },
    // The frontend's own words, in the page's language.
    { src: '~/plugins/i18n.js' },
    // A language switch fills the store first and keeps the scroll position.
    { src: '~/plugins/lang-switch.client.js' },
    { src: '~/plugins/babelfish.client.js' },
    { src: '~/plugins/vuex-persistedstate.client.js' },
    // Tags every Druxt component for the dev overlay.
    { src: '~/plugins/druxt-inspector.client.js' },
    // Keeps and previews an editor's unsaved changes.
    { src: '~/plugins/edit-drafts.client.js' },
    // An entity with an unsaved draft is not refetched on a live update.
    { src: '~/plugins/live-drafts.client.js' },
    // Marks a draft's changes in the page, word by word.
  ],

  // Auto import components (https://go.nuxtjs.dev/config-components)
  // `~/components/app` is flattened so the promo components are usable as
  // <AppDemoBar />, <AppDruxtNote />, <AppDruxtInspector /> and so on.
  components: [
    '~/components',
    { path: '~/components/app', prefix: 'App', pathPrefix: false },
  ],

  // Modules for dev and build (recommended) (https://go.nuxtjs.dev/config-modules)
  buildModules: [
    // https://go.nuxtjs.dev/eslint
    '@nuxtjs/eslint-module',
    // https://go.nuxtjs.dev/stylelint
    '@nuxtjs/stylelint-module',
    // The demo's share links and commands, from Drupal's config page. The
    // wrapper lets a build outlive a page that is not there yet.
    '~/modules/config-pages',
    // Custom Search API Lunr module.
    [
      '~/modules/search-api-lunr',
      {
        server: 'druxt',
        index: 'default',
      },
    ],
    // DruxtJS Site.
    'druxt-site',
    // Drupal's own CKEditor 5, mounted on the edit form's text fields.
    '@druxt-contrib/ckeditor',
    // Drupal's admin paths hand through to the backend.
    '@druxt-contrib/admin',
  ],

  publicRuntimeConfig: {
    // The browser builds file and logo URLs from this. A preview generated
    // against a throwaway backend sets PUBLIC_BASE_URL to a host that outlives
    // the build. Empty makes them same-origin, through the frontend's proxy.
    baseUrl: process.env.PUBLIC_BASE_URL ?? baseUrl,
    // The origin the head names in canonical links and share tags.
    siteOrigin: siteOrigin(),
    // Drupal's public origin: where the admin paths hand through to.
    drupalOrigin: drupalOrigin(),
    // Where the live socket opens, when not on the page's own host: read when
    // each page generates, so a reused webpack build still names it.
    socketsOrigin: liveOrigin(),
    // Whether the backend can put the demo back: druxt_umami's reset route,
    // which the mock does not have.
    demoReset: !mock,
  },

  // Modules (https://go.nuxtjs.dev/config-modules)
  modules: [
    // Nuxt.js Lunr.
    [
      '@nuxtjs/lunr-module',
      {
        // A path of its own per build: the index carries no hash, and a
        // browser that once cached a page in its place keeps it for a year.
        path: `search-index-${Date.now().toString(36)}`,
        // An index per language, stemmed for it.
        languages: ['en', 'es'],
        // Drupal's field names, as the Search API export sends them; the tag
        // and category names let "drinks" find what is tagged Drinks.
        fields: [
          'title',
          'field_body',
          'field_ingredients',
          'field_recipe_instruction',
          'field_tags',
          'field_recipe_category',
        ],
      },
    ],
    // https://go.nuxtjs.dev/bootstrap
    'bootstrap-vue/nuxt',
    // The word diff behind the marks on a drafted page.
    '@druxt-contrib/diff',
    '~/modules/storybook-proxy',
    // Live updates on /_live: open pages refresh when Drupal purges. It
    // attaches under `nuxt dev`; start.js attaches it in production.
    '@druxt-contrib/sockets',
    // Editors sign in on the site: the password grant through the Druxt
    // consumer, with the authorization code flow kept for a browser sent to
    // Drupal. The token route the grant posts to is the module's own under
    // `nuxt dev`, and server/start.js's on the generated site.
    // The password grant also opens a Drupal session, through the proxied
    // /user/login on this origin, so Drupal's own screens open signed in.
    [
      'druxt-auth',
      {
        clientId: process.env.OAUTH_CLIENT_ID || 'umami_druxt',
        passwordSession: true,
      },
    ],
    // Last: it puts the site's page on the router's routes, which exist
    // once the modules above have added them. It also writes robots.txt,
    // sitemap.xml, llms.txt and llms-full.txt into the export. The mock has
    // no admin screens to route to.
    ...(mock ? [] : ['~/modules/admin-routes']),
    '~/modules/seo-files',
  ],

  sockets: {
    path: '/_live',
    // Umami Go tables, beside the live updates every page gets.
    handlers: '~/server/live/handlers.js',
  },

  auth: {
    redirect: {
      callback: '/callback',
      // Signing in leaves the reader where they are: the dialog stays on the
      // page, and /login sends them on itself.
      home: false,
      logout: '/',
    },
    strategies: {
      // A Drupal session already open in the browser, from Drupal's own
      // login form, is ended by druxt_umami's route rather than refusing a
      // sign-in with the right password. The mock has no such route, so
      // there that sign-in is refused.
      'drupal-password': {
        endpoints: {
          ...(mock
            ? {}
            : {
                sessionLogout: '/druxt-umami/session/end',
                sessionLogoutMethod: 'post',
              }),
          csrfToken: '/session/token',
        },
      },
      github: {
        clientId: process.env.GITHUB_CLIENT_ID,
        clientSecret: process.env.GITHUB_CLIENT_SECRET,
        scope: false,
      },
    },
  },

  bootstrapVue: {
    bootstrapCSS: false,
    components: ['BBadge', 'BButton', 'BCollapse', 'BImg', 'BLink'],
    componentPlugins: [
      'BreadcrumbPlugin',
      'CardPlugin',
      'FormPlugin',
      'FormGroupPlugin',
      'FormInputPlugin',
      'FormSelectPlugin',
      'FormTextareaPlugin',
      'InputGroupPlugin',
      'LayoutPlugin',
      'ListGroupPlugin',
      'ModalPlugin',
      'NavbarPlugin',
      'SidebarPlugin',
      'SpinnerPlugin',
      // The save confirmation.
      'ToastPlugin',
    ],
  },

  // Druxt Configuration
  druxt: {
    // Drupal's admin is served on this origin, by server/start.js through
    // druxt-admin's proxy, so its links stay here. The mock has no admin to
    // proxy.
    admin: { mode: mock ? 'link' : 'proxy' },

    // The config page the share links come from: $druxtConfigPages.get('druxt_demo').
    configPages: { pages: ['druxt_demo'] },
    baseUrl,

    // Drupal's responses are kept for as long as its Cache-Control allows, so
    // a generate fetches each menu, view and entity once instead of once per
    // page that shows it. The backend sends max-age=300, which a build
    // finishes well inside. No `secret`: that would register Druxt's own
    // clear route as server middleware, and nothing here runs it. This site
    // serves generated files, and server/start.js answers
    // /_druxt/cache/clear itself, to rebuild once Drupal's saves stop.
    cache: { content: true },

    // Druxt Blocks module settings.
    blocks: {
      // Filter out all fields by default.
      query: { fields: [] },
    },

    // Druxty Entity module settings.
    entity: {
      // Disable deprecated fields.
      components: { fields: false },
      // Enable schema filter by default.
      query: { schema: true },
    },

    // Druxt Menu module settings.
    menu: {
      // Filter DruxtMenu required fields only.
      query: { requiredOnly: true },
    },

    // Druxt proxy settings.
    proxy: {
      // Enable API proxy based on environment variable.
      api: process.env.API_PROXY === '1',
    },

    // The editor's scripts and the pictures in a body come through the
    // site's own origin, which proxies Drupal's core and files paths.
    ckeditor: {
      scripts: '/core/assets/vendor/ckeditor5',
      files: { from: '/sites/default/files/', to: '/sites/default/files/' },
    },

    // Druxt Router module settings.
    router: {
      // Disable middleware/redirect support.
      // middleware: false
    },

    // Druxt Views module settings.
    views: {
      // Filter fields based on query bundle information if available.
      query: { bundleFilter: true },
    },
  },

  proxy: {
    '/en/jsonapi': baseUrl,
    '/es/jsonapi': baseUrl,
    '/core/assets': baseUrl,
    // The demo's reset route, druxt_umami's, called with the editor's token.
    '/druxt-umami': baseUrl,
  },

  hooks: {
    // Each proxied path adds a listener of its own to the server, and Drupal's
    // paths in two languages come to more than the ten Node warns above.
    listen: (server) => server.setMaxListeners(30),
  },

  // Build Configuration (https://go.nuxtjs.dev/config-build)
  build: {
    // sass-loader 10 is the newest that works with Nuxt 2's webpack, and it
    // calls Sass through its old API. Sass says so once per stylesheet.
    loaders: {
      scss: { sassOptions: { silenceDeprecations: ['legacy-js-api'] } },
    },

    // druxt-admin's operations helper is an ES module, which the server
    // bundle would otherwise hand to Node's require().
    transpile: ['defu', '@druxt-contrib/admin'],

    extend(config) {
      config.resolve.alias.vue$ = 'vue/dist/vue.esm.js'
      // The server bundle leaves node_modules to Node, so auth-next's
      // runtime, an ES module the bundle does carry, was handed Nuxt's own
      // defu 6 as a CommonJS external, which has no default export. Bundled
      // (see `transpile`) and pointed at the ES build, both the default and
      // the named import every importer here uses are there.
      config.resolve.alias.defu$ = require('path').join(
        require('path').dirname(require.resolve('defu')),
        'defu.mjs'
      )
      // This one ships its Vue 3 build, and swaps in the Vue 2 one from an
      // install script. An online editor runs no install scripts, and the
      // Vue 3 build then takes a compiler into the bundle that fails there.
      config.resolve.alias['vue-inbrowser-compiler-demi$'] = require.resolve(
        'vue-inbrowser-compiler-demi/vue2/index.esm.js'
      )
    },

    extractCSS: true,
  },

  storybook,

  telemetry: !mock,
}
