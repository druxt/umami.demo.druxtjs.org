# Druxt Umami - A decoupled food magazine

> Drupal Umami installation profile + DruxtSite

[![ci](https://github.com/druxt/umami.demo.druxtjs.org/actions/workflows/test.yml/badge.svg)](https://github.com/druxt/umami.demo.druxtjs.org/actions/workflows/test.yml)
[![storybook](https://raw.githubusercontent.com/storybooks/brand/master/badge/badge-storybook.svg)](https://storybook.umami.demo.druxtjs.org/)

This is a demonstration of how to create a DruxtSite using the Drupal 9 Umami installation profile.

View the site @ https://umami.demo.druxtjs.org

---

## Links

- DruxtJS: https://druxtjs.org
- Drupal Umami: https://www.drupal.org/docs/umami-drupal-demonstration-installation-profile
- DruxtJS Community Discord: https://discord.druxtjs.org

---

## Run it in the browser

[Open it in StackBlitz](https://stackblitz.com/github/druxt/druxt-example-umami/tree/1.0.x). It installs the site and starts it on the Umami mock, with no Drupal. The first start takes a few minutes.

## Run it with no Drupal

```bash
cd nuxt
yarn install
yarn dev
```

When no Drupal is named, `yarn dev` starts [Decoupled Drupal Mock](https://github.com/Decipher/decoupled-drupal-mock) with its Umami preset, a recording of a Umami install answered from memory, and runs the site against it. Stopping Nuxt stops the mock too. To sign in, use `editor`, `author` or `reader`, each with its name as the password.

To run against a real Drupal instead, name it:

```bash
DRUXT_BASE_URL=http://127.0.0.1:8888 yarn dev
```

`BASE_URL` does the same, and `yarn dev:nuxt` is the plain Nuxt command with no mock. The mock takes port 3005, or the next free one. Set `DRUXT_MOCK_PORT` to move it.

The mock holds what a stock Umami records. `nuxt/mock/` adds the `/es` routes, the search feed and password sign-in to that. What it does not have yet:

- Taxonomy term displays, so tags and recipe categories don't show a name or link anywhere.
- The contact form at `/contact`.
- The `druxt_demo` config page and the `articles_aside` view.
- Previews of unsaved content.
- The rich text editor, which loads CKEditor from Drupal's own files.
- Drupal's administration screens and the demo reset, which are switched off on the mock.

---

## Contributing

Open the whole demo, its Drupal backend, Nuxt frontend and demo content, in a dev container:

[![Open in DevPod!](https://devpod.sh/assets/open-in-devpod.svg)](https://devpod.sh/open#https://github.com/druxt/umami.demo.druxtjs.org)

---

## License

[MIT](https://github.com/druxt/umami.demo.druxtjs.org/blob/develop/LICENSE)
