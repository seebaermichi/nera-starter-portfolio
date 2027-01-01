# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.4.3] - 2027-01-01

### Changed

-   `@nera-static/plugin-contact-form` ^2.1.0 (was ^2.0.0) and `@nera-static/plugin-images` ^1.1.1 (was ^1.1.0), the versions the current `@nera-static/theme-business` 3.2.0 declares as its peers. A new site already got them, because npm installs the newest version in the range.

## [1.4.2] - 2026-12-27

### Changed

-   The published contact-form template in `theme/views/vendor/plugin-contact-form/` is that of `@nera-static/plugin-contact-form` 2.1.0, so a new site can set `subject_field` in `config/contact-form.yaml` to let a form field supply the email's subject. Without that key the rendered form is the same as before.

## [1.4.1] - 2026-12-27

### Fixed

-   The profile link in `config/social-media-links.yaml` and `config/structured-data.yaml` points to the placeholder `https://example.org/@your-name` instead of `https://example.com/@your-name`. The old one lay on the sample `origin`, so `nera check` (1.39.0 and later) reported it as a missing page of the site itself.

## [1.4.0] - 2026-12-24

### Added

-   `config/cms.yaml`, the editing schema Nera Pro reads (format `version: 1`, Nera Pro 1.42.0 and later): one entry per page type, keyed by its layout (`pages/home.pug`, `pages/default.pug`, `pages/contact.pug`, `pages/list.pug`, `pages/gallery.pug`), with a label and, per field, a label, a help text where useful and a `type` where the value alone would mislead; `facts` and `cards` name their entries' keys. A page on `pages/gallery.pug` is a "Project", Nera Pro puts a new one into `projects` (`folder`), and the help of its `image` says how the gallery's pictures are written in the text.

Nera ignores the file: a site builds the same `public/` with and without it. A site made from an earlier version does not change: a starter has no update path.

### Fixed

-   README: the starter is on theme-business 3.x (it still said 2.x).
-   The `sizes` of the hero, the project cards and the gallery images (`theme/views/partials/hero-media.pug`, `theme/views/partials/card-media.pug`, `config/images.yaml`) follow the grid of theme-business 3: a 64rem container, hero columns of 1.2fr and 1fr, a 4:3 hero frame. They still described theme-business 2's wider one, so a browser could load a larger image than it shows.

## [1.3.0] - 2026-12-07

### Changed

-   `@nera-static/theme-business` ^3.0.0 (was ^2.0.0): a new site gets the theme's "Plain" look, black on white with hairlines, instead of "Crust".
-   The ten sample images in `theme/assets/images/` are drawn in the neutral palette of theme-business' "Plain" look: white, the light greys of its surface and border, two mid-greys, its muted grey and its near-black text colour, with no colour accent (were Crust's cream, sand, ochre, rust, umber, brown, sage and teal). The compositions are the same, and the alt texts, the Tides lead and card text and the home page's palette sentence describe the greys. A site made from an earlier version keeps its images.

## [1.2.0] - 2026-12-03

A new site gets `@nera-static/theme-business` 2 and the current majors of the plugins. It looks and reads the same as one from 1.1.0. A site made from an earlier version is not affected: a starter has no update path (to move such a site to the new majors, follow the Migration sections of theme-business 2.0.0 and of the plugins named below).

### Changed

-   `@nera-static/theme-business` ^2.0.0 (was ^1.0.2), `@nera-static/plugin-contact-form` ^2.0.0 (was ^1.1.1), `@nera-static/plugin-social-media-links` ^3.0.0 (was ^2.3.0) and `@nera-static/plugin-structured-data` ^2.0.0 (was ^1.1.0). The other plugins are raised to their current releases: `plugin-images` ^1.1.0, `plugin-navigation` ^3.2.0, `plugin-sitemap` ^1.2.0.
-   The contact form's script comes from plugin-contact-form, which copies it to `public/_nera/contact-form.js` on every build: the form's template loads `/_nera/contact-form.js` (was `/js/contact-form.js`), so a site always runs the script of the plugin version it has installed. The comment in `config/contact-form.yaml` and the README name the new place.
-   The published templates in `theme/views/vendor/` are those of the plugin versions above (plugin-contact-form, plugin-navigation, plugin-social-media-links and plugin-structured-data changed, in formatting, comments and the script path; the rendered pages are otherwise the same).
-   Internal: `npm run lint` runs `nera-stan`, the tests use `@nera-static/test-utils`, and `npm test` runs the suite once (`npm run test:watch` watches). `scripts/sample-images.js` (not in the package) wraps its long lines and still renders the same images. The README has a Development section.

### Removed

-   `theme/assets/js/contact-form.js`, the copy of plugin-contact-form 1.x's script.

## [1.1.0] - 2026-11-22

### Added

-   Schema.org structured data: a scaffolded site depends on `@nera-static/plugin-structured-data` ^1.1.0 and writes one JSON-LD block into the `<head>` of every page, describing the studio as a `ProfessionalService` (name, image, city and country, profiles) and the site as a `WebSite` in the site's language. `nera build --check` and `nera validate` stay without findings, also with every check rule promoted to error and with `--lang de`.
-   `config/structured-data.yaml`: the studio's placeholder facts, the same as under `business:` in `config/app.yaml` and in `config/social-media-links.yaml`, which the plugin does not read; no `entity.name`, so the entity and the `WebSite` are named after `name` in `config/app.yaml` and `nera new --name` renames both; `config/plugin-order.yaml` runs the plugin last, as its README asks.
-   `theme/views/partials/head-extra.pug` fills the theme's `head-extra` seam with the plugin's view; `theme/views/vendor/plugin-structured-data/` is its published template, unchanged.
-   README: a First steps item naming the values of `config/structured-data.yaml` to replace and keep in step with `business:` and the social links.

### Changed

-   The package and starter description mention the structured data.

## [1.0.1] - 2026-10-20

### Changed

-   Published from CI via npm trusted publishing (OIDC), which validates the package's Trusted Publisher; the package contents are unchanged from 1.0.0.

## [1.0.0] - 2026-10-20

### Added

-   First release: the `portfolio` starter for `nera new --starter portfolio`. Requires `@nera-static/nera` 1.11.0 or later. An image-led portfolio for a designer on `@nera-static/theme-business` with one small script for the contact form and no third-party requests; a scaffolded site passes `nera build --check` and `nera validate` with no findings, also with every check rule promoted to error and with `--lang de`.
-   Dependencies merged into the site: `@nera-static/theme-business` ^1.0.2 and the plugins `plugin-contact-form` ^1.1.1, `plugin-images` ^1.0.2, `plugin-navigation` ^3.1.1, `plugin-social-media-links` ^2.3.0 and `plugin-sitemap` ^1.1.0.
-   `config/app.yaml`: `lang`, `name`, `robots`, `theme: business`, `origin: https://example.com` with a comment to replace it before deploying (the sitemap needs it), a placeholder city and country under `business:` (no address, phone, email or opening hours), and `translations.en` with `language_name` and every theme, footer-link and plugin text, so `--lang` copies them into a new entry to translate.
-   `config/theme.yaml` (`footer_links` to the imprint and privacy pages), `contact-form.yaml` (name, email, message and a privacy checkbox, every text a translation key, a placeholder recipient), `navigation.yaml`, `images.yaml` (`frontmatter_keys: [image]`, so a project's card image is a responsive picture, and a `sizes` that follows the theme's 2–4 column gallery grid, so a gallery image loads a variant near its cell width) and `social-media-links.yaml` (no `target="_blank"`, one placeholder link).
-   `theme/views/partials/`: the theme's seams filled with the plugins' output: `hero-media`, `card-media`, `contact-form`, `nav-main` and `footer-extra`; the hero and the card pictures declare `sizes` that follow the theme's hero columns and card grid instead of `100vw`.
-   `theme/views/vendor/`: the published templates of plugin-contact-form, plugin-images, plugin-navigation and plugin-social-media-links (without `fontawesome-cdn-link.pug`, which loads a CDN), unchanged.
-   `theme/assets/js/contact-form.js`: the client script plugin-contact-form 1.1.1 publishes; it opens the visitor's own mail program, nothing is sent by the site.
-   `pages/index.md` (home with the hero and a card per project), `pages/projects/index.md` (the projects index on the theme's list view), three projects `tides`, `blocks` and `orbits` on the theme's gallery view with three captioned images each, `about.md` and `contact.md` (the form and the city); the pages never name the person, so `--name` renames the site.
-   `theme/assets/images/`: the hero and nine project images, abstract compositions generated by the repository's `scripts/sample-images.js`, the starter's own work under its MIT licence.
-   `theme/assets/favicon.ico`: a small grey placeholder icon, built to `public/favicon.ico` so a browser's default request finds a file; the README's First steps say to replace it.
-   `pages/imprint.md` and `pages/privacy.md`: clearly marked placeholders citing § 5 DDG and the TDDDG, to be replaced by the site owner's own legal texts.
