# Changelog

Every change to the Druxt Umami demo is documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).
The demo is a site without releases, so changes are grouped by date.

## Unreleased

### Added

- The Babelfish, beside the language switch, shows any part of a page in
  the other language without leaving it. With the fish on, the part under
  the pointer turns into Spanish, or English on a Spanish page, and back
  again when the pointer moves on, while links still work. On a phone a tap
  turns a part over, one at a time, and a second tap turns it back, or, on a
  link, follows it. It reaches Drupal's content, its field labels, tag names, menus,
  views and search results, and the site's own text, sentences with code in them included, and the search field, each
  outlined in its own colour, and keeps a banner at its height. A part
  Drupal has no translation for says so. Escape turns the fish off.
- Changing language keeps the reader's place. The page in the new language
  replaces the old one where it stands, with no blank page between them and
  no jump to the top, because its content is fetched before the address
  changes. An editor keeps the edit form open, and a visitor who switches
  from the menu keeps the menu open. The form in the new language builds
  under a still picture of the one it replaces, so the form never blinks
  out and the page stays where the editor was.
- The language switch shows each language with a flag for where the
  visitor is, found in the browser: the clock's time zone first, so a
  browser in Sydney set to American English still sees Australia's flag
  beside English, then the browser's own languages. One that names no
  country sees the United Kingdom's. The switch is in the masthead from tablet width up,
  so changing language no longer means opening the menu. Windows, whose
  emoji font draws a flag as two letters, gets a drawn flag instead.
- The demo resets itself to its fresh content every day at 16:00 UTC, and
  the same reset can be run on demand as a Lagoon task. One reset runs at a
  time, whether the route, the cron or the task starts it.
- The front page's recipe-of-the-week banner is a carousel of Drupal's
  banner blocks, from a `front_carousel` view block, with Umami Go first. Each
  slide names itself in its kicker, and it moves by its bars, its arrows, the
  keyboard or a swipe.
- The Umami Go page's hero takes its title and words from the same Drupal
  banner block, in the page's language, on the banner's night lattice, with
  its cards fanned on an arc.
- Repository tooling at the root: commit message lint, commit hooks, prose
  lint, and the documents the Druxt repository standard asks for.
- The whole demo runs in one Lagoon environment, `main`, which does not idle.
- The site builds when its container starts, against its own Drupal.
- An editorial theme, and demo tools that show how each page is built.
- Umami Go at `/play`, a card game for two to five dealt from the magazine's
  recipes over the live WebSocket: a table to start or join by code or QR
  code, simultaneous picks with a swap, three scored rounds, and a Play link
  in the main menu. It shares with a card of its own, and a table's link
  previews as an invitation to that table. Recipe cards render through
  DruxtEntity, so a recipe edited in Drupal changes in every hand, and the
  server deals the deck with the Druxt client.
- Open pages refresh what a content change touches as soon as Drupal purges,
  over a WebSocket through `@druxt-contrib/sockets`, vendored, ahead of the
  rebuild.
- Editing in place: a signed-in editor's changes are kept as a draft in the
  browser, shown on the page with their differences marked, and can be
  thrown away from the banner. Saving says when Drupal has the change and
  when the pages catch up, and the tabs link to Drupal's own screens for the
  node.
- Sign in from any page, in a dialog, with `/login` as the page behind it.
  Signing in also opens a Drupal session, so the tabs' Drupal screens, served
  on this origin, open signed in.
- Search matches tags, categories, the start of a word and near misses, keeps
  its query and scroll position, and narrows results by type, category and
  tag.
- `robots.txt`, `sitemap.xml`, `llms.txt` and `llms-full.txt`, with every page
  pointing at `llms.txt`.
- An accessibility audit and a Lighthouse run with score floors in CI.

### Changed

- Drupal 11.5: `drupal/core-recommended` 11.5.1, up from 11.4.13.
- The backend moves to Drupal 11, and runs without Docker for development
  and CI.
- Drupal 11.4.8 and `drupal/druxt` 1.3.1.
- The druxt.js 0.25.0 dev snapshot.
- Druxt 0.25.0 from the npm `dev` channel, in place of the older dev
  snapshot, with axios 0.34. The language prefix and block content patches
  are upstream.
- Druxt 0.26.0, the release, with each package pinned to its exact version.
  Field labels and descriptions are in the page's language, from Drupal's
  translated field settings, and the language patches for entities and views
  are upstream. A generate reuses Drupal's responses for as long as their
  `Cache-Control` allows. druxt-entity 0.30.0 keeps a field's fetch key apart
  for each display, so an edit form opened on a generated page fetches its
  own widgets, and no druxt patch is left.
- druxt-auth 0.5.0 from npm, with a patch adding its unreleased static-server
  middleware, in place of the vendored copy.
- Every axios in the site is 0.34, including the copies `@nuxtjs/axios` and
  `@nuxtjs/auth-next` bring, which were 0.21 and 0.26 and open to axios's
  SSRF and credential leak advisory.
- Drupal's responses may be cached for five minutes, and content changes
  rebuild the site through Purge.
- The site's text is compressed, its images cached and its fonts load beside
  the first paint.
- A path with no page answers 404, with the site's not-found page, so a dead
  link or stale redirect shows up as one.

### Fixed

- Switching language with the edit form open sometimes left an unsaved draft
  nobody made. The rich text editor rewrote the summary it was given in its
  own markup, and the form took that for an edit.
- The Spanish edit form is Spanish throughout. Its add buttons, tag field
  and tag names, the difficulty's choices and the moderation state read in
  Spanish, where they read in English before. The difficulty's choices
  come from Drupal's translation of the field, and "Difícil" is spelt
  right in it.
- The recipe's times, servings and difficulty stay on one line in the edit
  form when a label wraps, as "Tiempo de preparación" does in Spanish, or an
  error shows under one of them.
- The recipe category's choices show in the edit form, in either language.
  They were missing, so the form showed the label with nothing under it.
- Changing language with the edit form open no longer leaves a draft of
  one language's text under the other. The form opens fresh in the new
  language, and the page's copy of the entity stays in its own language.
- A navigation while the language switch is still finding the page's
  translations leaves links to the page that is showing, not the one before.
- Save counts only the fields an editor changed. A formatted text's
  `processed` HTML, which Drupal computes, no longer counts as an edit.
- On the live domain, Umami Go, live updates and presence connect again. The
  domain's CDN does not pass WebSockets, so production opens its socket on its
  own Lagoon route, named in the runtime config as `socketsOrigin`.
- A Lagoon preview shares and links its own site address, not Drupal's, so
  its share cards show their images.
- On a wide screen, or zoomed out, a banner image narrower than the screen
  keeps its own size beside the words, fading into the night lattice, rather
  than being stretched and cropped. The masthead and the bar above it keep
  their contents within 1600px.
- The Umami Go share card shows the hero's fan of cards on its arc, over the
  banner's night lattice, rendered from the live page by
  `nuxt/scripts/render-og-umami-go.js`.
- The sitemap lists content only, leaving out tag listings, Drupal's `/node`
  and the JSON:API documents the build crawled, and tag pages are `noindex`.
- Every page points at `llms-full.txt` as well as `llms.txt`, and `llms.txt`
  links DruxtJS, the source, the Entity Explorer and Umami Go.
- Analytics is the demo sites' GA4 property, loaded only on the live site, in
  place of a Universal Analytics tag that every preview reported to.
- Switching language fetches views and blocks again in the new language,
  even while the first fetch is still running.
- A Spanish front page is the home page, with its banner and in Spanish.

### Security

- Twig 3.32.1 for its advisories of 21 December 2026: a sandbox bypass
  ([CVE-2026-156287](https://symfony.com/cve-2026-156287), high), a sandbox
  `__toString()` policy bypass
  ([CVE-2026-156288](https://symfony.com/cve-2026-156288)), and macros and
  embed blocks that ignore an enclosing `autoescape` tag
  ([CVE-2026-156285](https://symfony.com/cve-2026-156285),
  [CVE-2026-156286](https://symfony.com/cve-2026-156286)).
- Drupal core 11.5.1 fixes core's advisory of 26 November 2026 on a site
  takeover through the installer, which 11.4.13 was still open to.
- JSON:API Resources 1.10.0 for SA-CONTRIB-2026-0417, a critical information
  disclosure, with composer/installers 2.4.0, vlucas/phpdotenv 5.8.1 and
  lcobucci/jwt 5.6.2 for their own advisories.
- PHP is 8.3.37, through Lagoon's 26.11.4 images for PHP, the CLI and nginx.
  It fixes PHP's advisories of 19 November 2026, among them
  [CVE-2026-129289](https://github.com/php/php-src/security/advisories/GHSA-qc49-hpvq-g2w6)
  (a request smuggled to PHP-FPM over a reused connection), and October's
  [CVE-2026-109618](https://github.com/php/php-src/security/advisories/GHSA-w8hw-w9fx-j79w)
  and
  [CVE-2026-109619](https://github.com/php/php-src/security/advisories/GHSA-6wmf-4rv5-p3rp)
  (remote code execution), which the 26.8.1 images predate.
- Drupal core is 11.4.11, for the remote code execution in
  [SA-CORE-2026-014](https://www.drupal.org/sa-core-2026-014) and the
  cross-site scripting in
  [SA-CORE-2026-015](https://www.drupal.org/sa-core-2026-015) and
  [SA-CORE-2026-016](https://www.drupal.org/sa-core-2026-016).
- The Gin admin theme is 5.0.16, for the cross-site scripting in
  [SA-CONTRIB-2026-219](https://www.drupal.org/sa-contrib-2026-219). The 4.x
  fix does not support Drupal 11.4, so Gin moves a major version, with Gin
  Toolbar 3.0.3, which Gin 5 requires.
- Simple OAuth is 6.1.3, for the access bypass in SA-CONTRIB-2026-242. Its
  token endpoint now answers 415 to anything but a form-encoded body. The
  frontend's sign-in already posts forms, and a test now pins the 415.
- Simple OAuth is 6.1.4, for the critical access bypass in
  [SA-CONTRIB-2026-296](https://www.drupal.org/sa-contrib-2026-296). Drupal
  core is 11.4.12, which brings the Symfony releases for their open
  advisories.
- Drupal core is 11.4.13, for the installer reinstall in
  [SA-CORE-2026-017](https://www.drupal.org/sa-core-2026-017) and the gadget
  chain in [SA-CORE-2026-018](https://www.drupal.org/sa-core-2026-018).
