# Druxt example: Umami

[![CI](https://github.com/druxt/druxt-example-umami/actions/workflows/ci.yml/badge.svg)](https://github.com/druxt/druxt-example-umami/actions/workflows/ci.yml)
[![Storybook](https://raw.githubusercontent.com/storybooks/brand/master/badge/badge-storybook.svg)](https://storybook.umami.demo.druxtjs.org/)
[![License: MIT and GPL-2.0-or-later](https://img.shields.io/badge/license-MIT%20and%20GPL--2.0--or--later-blue.svg)](#license)

Drupal's [Umami food magazine](https://www.drupal.org/docs/umami-drupal-demonstration-installation-profile), built with [Druxt](https://druxtjs.org) and [Bootstrap](https://getbootstrap.com). Read it in English or Spanish, sign in and edit a recipe.

[![The Umami front page: three recipe and article cards under the site header](docs/poster-wide.webp)](https://umami.demo.druxtjs.org)

## Try it

Visit the live site at [umami.demo.druxtjs.org](https://umami.demo.druxtjs.org), or open the code in your browser:

[![Open in StackBlitz](https://developer.stackblitz.com/img/open_in_stackblitz_small.svg)](https://stackblitz.com/github/druxt/druxt-example-umami)

Or on your own machine:

```bash
cd nuxt
yarn install
yarn dev
```

Open <http://localhost:3000>. You don't need Drupal: the site runs on [recorded responses](https://github.com/Decipher/decoupled-drupal-mock). To sign in, use `editor`, `author` or `reader`, each with its name as the password.

| Recipes                                                                                         | A recipe                                                                         | Spanish                                         |
| ----------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------- | ----------------------------------------------- |
| ![The recipes page: a large brownie photo above filters for the recipe list](docs/recipes.webp) | ![A pasta bake recipe, with its times, ingredients and method](docs/recipe.webp) | ![The front page in Spanish](docs/spanish.webp) |

## What it shows

- Pages laid out by Drupal's own blocks and menus
- Recipes and articles, through Druxt Entity and Druxt Views
- Two languages, with a switch on every page
- Search, sign in and editing in place

## How it works

Druxt draws each part of a page with the Vue component that matches its name in Drupal:

| In Drupal                | In `nuxt/components/druxt/`   |
| ------------------------ | ----------------------------- |
| A recipe on its own page | `entity/node/recipe/Full.vue` |
| A recipe as a card       | `entity/node/recipe/Card.vue` |
| The recipes view         | `view/recipes/Page1.vue`      |
| The main menu            | `menu/Main.vue`               |
| The footer region        | `block-region/Footer.vue`     |

Change the file and every use of it changes.

## Use a real Drupal

The backend is in [`drupal/`](drupal/README.md) and needs only PHP and Composer. Start it and leave it running. Then, in another terminal at the root of the repository:

```bash
cd nuxt
DRUXT_BASE_URL=http://127.0.0.1:8888 yarn dev
```

Or open the whole demo, backend included, in a dev container:

[![Open in DevPod!](https://devpod.sh/assets/open-in-devpod.svg)](https://devpod.sh/open#https://github.com/druxt/druxt-example-umami)

## Good to know

These need a real Drupal:

- Names and links for tags and recipe categories
- The contact form
- Previews of unsaved content
- The rich text editor
- Drupal's administration screens and the demo reset

The recorded Drupal takes port 3005, or the next free one. Set `DRUXT_MOCK_PORT` to move it.

## Contributing

[CONTRIBUTING.md](CONTRIBUTING.md) covers the setup and code checks. Questions are welcome on the [Druxt Discord](https://discord.druxtjs.org).

## License

[MIT](LICENSE), except:

- `drupal/` is [GPL-2.0-or-later](drupal/LICENSE), as Drupal is.
- The photos in the `docs/` screenshots come from Drupal's Umami demo content. Most are by Keith Jay and Elliot Ward, under [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/).
