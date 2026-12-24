import fs from 'node:fs'
import path from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'
import { satisfiesFloor } from '@nera-static/plugin-utils/guard'
import { listFiles, loadYaml, parseYaml } from '@nera-static/test-utils'

const ROOT = path.resolve(import.meta.dirname, '..')

/** Parses the `package.json` under `dir`, relative to the package root. */
function readPackage(dir = '.') {
    return JSON.parse(fs.readFileSync(path.join(ROOT, dir, 'package.json'), 'utf-8'))
}

const pkg = readPackage()

// The theme and the plugins a scaffolded site gets (ROADMAP-ai.md L5, plan D4).
const DEPENDENCIES = [
    '@nera-static/plugin-contact-form',
    '@nera-static/plugin-images',
    '@nera-static/plugin-navigation',
    '@nera-static/plugin-sitemap',
    '@nera-static/plugin-social-media-links',
    '@nera-static/plugin-structured-data',
    '@nera-static/theme-business',
]

describe('package.json starter contract', () => {
    it('names the starter with a label and a description', () => {
        expect(pkg.nera.starter.label).toBe('Portfolio')
        expect(pkg.nera.starter.description.trim()).not.toBe('')
        // The `nera new` picker shows the npm description, so both say the same.
        expect(pkg.description).toBe(pkg.nera.starter.description)
    })

    it('is found by the starter search', () => {
        expect(pkg.keywords).toEqual(['nera', 'nera-starter', 'static-site-generator', 'starter', 'portfolio'])
    })

    it('depends on the business theme and its six plugins, with caret ranges', () => {
        expect(Object.keys(pkg.dependencies).sort()).toEqual(DEPENDENCIES)
        for (const range of Object.values(pkg.dependencies)) expect(range).toMatch(/^\^\d+\.\d+\.\d+$/)
        expect(pkg.peerDependencies).toBeUndefined()
        expect(pkg.optionalDependencies).toBeUndefined()
    })

    it('uses theme-business 3 and plugins that satisfy its peer ranges', () => {
        // A caret range stays in the major of its floor.
        const satisfies = (range, floor) => {
            const version = range.slice(1)
            return version.split('.')[0] === floor.split('.')[0] && satisfiesFloor(version, floor)
        }
        expect(satisfies(pkg.dependencies['@nera-static/theme-business'], '3.0.0')).toBe(true)
        const peers = Object.entries(readPackage('node_modules/@nera-static/theme-business').peerDependencies)
        expect(peers.length).toBeGreaterThan(0)
        for (const [name, range] of peers) {
            expect(range, name).toMatch(/^\^\d+\.\d+\.\d+$/)
            expect(satisfies(pkg.dependencies[name], range.slice(1)), name).toBe(true)
        }
        // plugin-contact-form 2.0.0 ships its script to /_nera/contact-form.js.
        expect(satisfies(pkg.dependencies['@nera-static/plugin-contact-form'], '2.0.0')).toBe(true)
        // plugin-structured-data names the entity after app.name since 1.1.0.
        expect(satisfies(pkg.dependencies['@nera-static/plugin-structured-data'], '2.0.0')).toBe(true)
    })

    it('has no lifecycle scripts besides prepare', () => {
        const lifecycle = [
            'preinstall', 'install', 'postinstall', 'prepublish',
            'preprepare', 'postprepare', 'prepublishOnly', 'prepack', 'postpack',
            'publish', 'postpublish',
        ]
        expect(Object.keys(pkg.scripts).filter((s) => lifecycle.includes(s))).toEqual([])
        expect(Object.keys(pkg.scripts).sort()).toEqual(['lint', 'prepare', 'test', 'test:watch'])
        expect(pkg.scripts.prepare).toBe('husky')
    })

    it('ships the starter folders plus the changelog', () => {
        // What `nera new --starter` copies (nera-cli/src/starter.js) is pages,
        // config, theme, assets, plugins and .neraignore; this starter uses the
        // first three. The image script under scripts/ stays out (plan D2).
        expect([...pkg.files].sort()).toEqual(['CHANGELOG.md', 'config', 'pages', 'theme'])
    })

    it('declares the toolchain floor and the npm package form', () => {
        expect(pkg.engines.node).toBe('>=22.12.0')
        expect(pkg.repository.url).toBe('git+https://github.com/seebaermichi/nera-starter-portfolio.git')
        expect(pkg.devDependencies['@nera-static/nera']).toMatch(/^\^1\.(1[3-9]|[2-9]\d)\./)
    })

    it('builds the sample images with the sharp that plugin-images uses, so it installs once', () => {
        const images = readPackage('node_modules/@nera-static/plugin-images')
        expect(pkg.devDependencies.sharp).toBe(images.dependencies.sharp)
        expect(pkg.dependencies.sharp).toBeUndefined()
    })
})

// The seams of theme-business this starter fills (ROADMAP-themes.md §S2.4, §S3.2).
const SEAMS = ['hero-media', 'card-media', 'contact-form', 'nav-main', 'footer-extra', 'head-extra']

// The `sizes` derived from theme-business' assets/css/theme.css: the
// `.cards` grid, the `.hero__inner` columns and the `.gallery` grid.
const CARD_SIZES = '(min-width: 68em) 20.6em, (min-width: 58.5em) 31vw, (min-width: 39.9em) 46vw, 100vw'
const HERO_SIZES = '(min-width: 68em) 27.3em, (min-width: 48em) 41vw, 100vw'
const GALLERY_SIZES = '(min-width: 68em) 15.1em, (min-width: 64em) 23vw, (min-width: 48em) 31vw, 46vw'

describe('theme folder', () => {
    it('ships none of the scaffold-default views, which would shadow the theme', () => {
        for (const file of ['theme/views/layouts/layout.pug', 'theme/views/pages/default.pug']) {
            expect(fs.existsSync(path.join(ROOT, file)), file).toBe(false)
        }
    })

    it('fills the seams, each with the plugin template the theme names for it', () => {
        const includes = {
            'hero-media': '/vendor/plugin-images/picture',
            'card-media': '/vendor/plugin-images/picture',
            'contact-form': '/vendor/plugin-contact-form/contact-form',
            'nav-main': '/vendor/plugin-navigation/partials/link-list-navigation',
            'footer-extra': '/vendor/plugin-social-media-links/social-media-links',
            'head-extra': '/vendor/plugin-structured-data/index',
        }
        expect(Object.keys(includes)).toEqual(SEAMS)
        for (const seam of SEAMS) {
            const file = path.join(ROOT, 'theme/views/partials', `${seam}.pug`)
            expect(fs.readFileSync(file, 'utf-8'), seam).toMatch(new RegExp(`^include ${includes[seam]}$`, 'm'))
        }
    })

    it('reads the card and hero images from the `image` frontmatter key plugin-images resolves', () => {
        const partial = (seam) => fs.readFileSync(path.join(ROOT, 'theme/views/partials', `${seam}.pug`), 'utf-8')
        expect(partial('card-media')).toContain('item.meta.images.image')
        expect(partial('hero-media')).toContain('meta.images.image')
        expect(partial('hero-media')).toContain('loading: \'eager\'')
        expect(readConfig('images').frontmatter_keys).toContain('image')
    })

    it('sizes the card and hero images to the theme\'s grid, not the gallery\'s config value', () => {
        const partial = (seam) => fs.readFileSync(path.join(ROOT, 'theme/views/partials', `${seam}.pug`), 'utf-8')
        expect(partial('card-media')).toContain(`sizes: '${CARD_SIZES}'`)
        expect(partial('hero-media')).toContain(`sizes: '${HERO_SIZES}'`)
        expect(readConfig('images').sizes).toBe(GALLERY_SIZES)
    })

    it('derives those sizes from the grid the installed theme still has', () => {
        const theme = path.join(ROOT, 'node_modules/@nera-static/theme-business')
        const { size } = loadYaml(path.join(theme, 'config/theme.yaml')).tokens
        expect(size).toMatchObject({ base: '1.0625rem', width: '64rem', space: '1.5rem' })
        const css = fs.readFileSync(path.join(theme, 'assets/css/theme.css'), 'utf-8')
        // Every column layout of the three grids, in source order.
        const columns = (selector) => [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
            .filter(([, selectors]) => selectors.trim().split('\n').at(-1).trim() === selector)
            .flatMap(([, , body]) => body.match(/(?<=grid-template-columns: )[^;]+/g) ?? [])
        expect(columns('.hero__inner:has(> .hero__media:not(:empty))')).toEqual(['minmax(0, 1.2fr) minmax(0, 1fr)'])
        expect(columns('.cards')).toEqual(['repeat(auto-fill, minmax(min(100%, 16rem), 1fr))'])
        expect(columns('.gallery')).toEqual([2, 3, 4].map((count) => `repeat(${count}, minmax(0, 1fr))`))
    })

    it('ships every plugin\'s published views unedited, as the installed version publishes them', () => {
        const vendor = path.join(ROOT, 'theme', 'views', 'vendor')
        const plugins = fs.readdirSync(vendor).sort()
        // Every plugin dependency that publishes views.
        expect(plugins).toEqual(Object.keys(pkg.dependencies)
            .filter((name) => name.startsWith('@nera-static/plugin-'))
            .map((name) => name.replace('@nera-static/', ''))
            .filter((name) => fs.existsSync(path.join(ROOT, 'node_modules', '@nera-static', name, 'views'))))
        for (const plugin of plugins) {
            const views = path.join(ROOT, 'node_modules', '@nera-static', plugin, 'views')
            expect(listFiles(path.join(vendor, plugin)), plugin).toEqual(listFiles(views))
            for (const file of listFiles(views)) {
                expect(fs.readFileSync(path.join(vendor, plugin, file), 'utf-8'), `${plugin}/${file}`)
                    .toBe(fs.readFileSync(path.join(views, file), 'utf-8'))
            }
        }
    })

    it('ships no copy of the contact form\'s script, which every build writes to /_nera/', () => {
        expect(listFiles(path.join(ROOT, 'theme'), ['.js'])).toEqual([])
        expect(fs.readFileSync(path.join(ROOT, 'theme/views/vendor/plugin-contact-form/contact-form.pug'), 'utf-8'))
            .toContain("script(src='/_nera/contact-form.js')")
        // Nor does any starter file point at the old copy.
        for (const dir of ['config', 'pages', 'theme']) {
            for (const file of listFiles(path.join(ROOT, dir), ['.md', '.pug', '.yaml'])) {
                expect(fs.readFileSync(path.join(ROOT, dir, file), 'utf-8'), `${dir}/${file}`)
                    .not.toMatch(/(?<!_nera)\/js\/contact-form\.js/)
            }
        }
    })
})

/** Parses `config/<name>.yaml`. */
const readConfig = (name) => loadYaml(path.join(ROOT, 'config', `${name}.yaml`))

/** The literal keys of every `t('…')` call in the .pug files under `dir`. */
function literalKeys(dir) {
    return listFiles(dir, ['.pug'])
        .flatMap((f) => [...fs.readFileSync(path.join(dir, f), 'utf-8').matchAll(/\bt\('([^']+)'\)/g)])
        .map((match) => match[1])
}

/** The texts of config/contact-form.yaml, every one a t() key in the plugin's template. */
function contactFormKeys(config) {
    const keys = [
        'subject', 'submit_label', 'error_required', 'error_email',
        'checkbox_checked_label', 'checkbox_unchecked_label', 'intro_text', 'consent_text',
    ].map((key) => config[key])
    for (const field of config.fields) {
        keys.push(field.label, ...(field.options || []).map((option) => option.label))
        if (field.placeholder) keys.push(field.placeholder)
    }
    return keys
}

describe('site config', () => {
    const appYaml = fs.readFileSync(path.join(ROOT, 'config/app.yaml'), 'utf-8')
    const app = parseYaml(appYaml)

    it('keeps the lines `nera new --name/--lang` edit, the theme, the origin and a translations entry', () => {
        // setAppValue and addLangTranslations in nera-cli/src/scaffold.js are line-based.
        expect(appYaml).toMatch(/^name: \S.*$/m)
        expect(appYaml).toMatch(/^lang: en$/m)
        expect(appYaml).toMatch(/^theme: business$/m)
        expect(appYaml).toMatch(/^translations:\n {4}en:$/m)
        expect(app.origin).toBe('https://example.com')
    })

    it('gives app.business only a city and a country (plan D4)', () => {
        expect(app.business).toEqual({ city: expect.any(String), country: expect.any(String) })
    })

    it('translates every theme, plugin, seam-override and footer-link key', () => {
        const keys = new Set([
            'language_name',
            ...literalKeys(path.join(ROOT, 'node_modules/@nera-static/theme-business/views')),
            // The site's own views and, in vendor/, the plugins' published ones.
            ...literalKeys(path.join(ROOT, 'theme/views')),
            ...readConfig('theme').footer_links.map((link) => link.label),
            ...contactFormKeys(readConfig('contact-form')),
        ])
        const missing = [...keys].filter((key) => typeof app.translations.en[key] !== 'string')
        expect(missing).toEqual([])
    })

    it('carries no opening-hours translations, since no page shows them', () => {
        for (const key of ['Mon–Fri', 'Sat', 'Sun', 'Closed on public holidays.']) {
            expect(app.translations.en[key], key).toBeUndefined()
        }
    })

    it('links the imprint and the privacy page from the footer and the consent text', () => {
        expect(readConfig('theme').footer_links).toEqual([
            { label: 'Imprint', href: '/imprint.html' },
            { label: 'Privacy', href: '/privacy.html' },
        ])
        expect(app.translations.en.contact_consent).toContain('href="/privacy.html"')
    })

    it('asks only for name, email, message and the privacy checkbox', () => {
        const form = readConfig('contact-form')
        expect(form.recipient).toBe('hello@example.com')
        expect(form.fields.map((field) => [field.name, field.type])).toEqual([
            ['name', 'text'], ['email', 'email'], ['message', 'textarea'], ['privacy', 'checkbox'],
        ])
        expect(form.fields.every((field) => field.required)).toBe(true)
    })

    it('configures images, navigation and social links as the theme expects', () => {
        expect(readConfig('images')).toEqual({ eager_first: false, og: false, frontmatter_keys: ['image'], sizes: GALLERY_SIZES })
        const navigation = readConfig('navigation')
        expect(Object.keys(navigation)).toEqual(['elements'])
        expect(navigation.elements.map((element) => element.href)).toEqual([
            '/index.html', '/projects/index.html', '/about.html', '/contact.html',
        ])
        const social = readConfig('social-media-links')
        expect(social.open_in_new_tab).toBe(false)
        expect(social.social_media_links).toHaveLength(1)
    })

    it('runs plugin-structured-data last, in the shape core reads', () => {
        expect(readConfig('plugin-order')).toEqual({ 'plugin-order': [{ end: ['plugin-structured-data'] }] })
    })

    it('describes the studio as a ProfessionalService that mirrors app.business and the social links', () => {
        const { entity, ...rest } = readConfig('structured-data')
        expect(rest).toEqual({})
        expect(entity).toEqual({
            type: 'ProfessionalService',
            image: '/images/hero.jpg',
            address: {
                addressLocality: app.business.city,
                addressCountry: app.business.country,
            },
            same_as: readConfig('social-media-links').social_media_links.map((link) => link.href),
        })
        // theme/assets/ is committed and copied into public/, so the image is there after a build.
        expect(fs.existsSync(path.join(ROOT, 'theme/assets', entity.image))).toBe(true)
    })

    it('leaves the entity\'s name to `name` in config/app.yaml, which `nera new --name` sets', () => {
        expect(readConfig('structured-data').entity).not.toHaveProperty('name')
    })
})

// The sample images scripts/sample-images.js renders (plan D2).
const IMAGES_DIR = path.join(ROOT, 'theme/assets/images')

// What plugin-images names its variants (`<base>-<hash8>-<width>.<ext>`), plus
// the usual hand-made `-800w` / `@2x` suffixes: the starter ships originals only.
const VARIANT_NAME = /(-[0-9a-f]{8}-\d+|-\d+w|@\dx)\.\w+$/

describe('sample images', () => {
    const images = listFiles(IMAGES_DIR)

    it('are a few JPEGs, the hero among them', () => {
        expect(images).toContain('hero.jpg')
        expect(images.length).toBeLessThanOrEqual(12)
        for (const file of images) expect(file, file).toMatch(/^[a-z0-9-]+\.jpg$/)
    })

    it('ships originals only, no resized variants and no image cache', () => {
        expect(images.filter((file) => VARIANT_NAME.test(file))).toEqual([])
        expect(fs.existsSync(path.join(ROOT, '.nera-cache'))).toBe(false)
        expect(listFiles(path.join(ROOT, 'theme')).filter((f) => f.split('/').includes('.nera-cache'))).toEqual([])
    })

    it.each(images)('%s is at most 100 KB and wide enough for plugin-images to scale down', async (file) => {
        const source = path.join(IMAGES_DIR, file)
        expect(fs.statSync(source).size).toBeLessThanOrEqual(100 * 1024)
        const { format, width, height } = await sharp(source).metadata()
        expect(format).toBe('jpeg')
        expect(width).toBeGreaterThanOrEqual(1200)
        expect(width).toBeLessThanOrEqual(1600)
        // 4:3, the ratio of theme-business' cards, gallery cells and hero.
        expect(width * 3).toBe(height * 4)
    })
})
