import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, inject, it } from 'vitest'
import {
    expectCleanBuild, frontmatter, jsonLd, listFiles, loadYaml, nera, parseYaml, readPublic, STRICT_VALIDATE, tempDir,
} from '@nera-static/test-utils'
import { NEW_NAME } from './global-setup.js'

const ROOT = path.resolve(import.meta.dirname, '..')
const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'package.json'), 'utf-8'))

// Scaffolded by test/global-setup.js.
const { site, siteStrict, siteDe } = inject('sites')

// What `nera new --starter` copies into a site (nera-cli/src/starter.js).
const STARTER_ENTRIES = ['pages', 'config', 'theme', 'assets', 'plugins', '.neraignore']

// The three sample projects, in their `order` (plan D3).
const PROJECTS = ['tides', 'blocks', 'orbits']

// The page set of plan D3, as built.
const PAGES = [
    'index.html', 'about.html', 'contact.html', 'imprint.html', 'privacy.html',
    'projects/index.html', ...PROJECTS.map((project) => `projects/${project}.html`),
]

// The legal placeholders are `robots: noindex`, so the sitemap leaves them out.
const NOINDEX = ['imprint.html', 'privacy.html']

const read = (dir, file) => fs.readFileSync(path.join(dir, file), 'utf-8')

// The opening tag plugin-structured-data's view writes.
const LD_JSON_TAG = '<script type="application/ld+json">'

// The `sizes` a seam override passes to plugin-images' picture mixin.
const seamSizes = (seam) => read(ROOT, `theme/views/partials/${seam}.pug`).match(/^ {4}sizes: '([^']+)',$/m)[1]

// Every `sizes` attribute in `html`, on <source> and <img> alike.
const sizesOf = (html) => [...html.matchAll(/\ssizes="([^"]*)"/g)].map(([, sizes]) => sizes)

// A built page's <main>, so the header and the footer every page shares stay out.
function main(site, file) {
    const match = readPublic(site, file).match(/<main\b[\s\S]*?<\/main>/)
    expect(match, file).not.toBeNull()
    return match[0]
}

// Build the site with the CLI and read what it published: every file below
// public/ → its bytes.
async function publishedFiles(site) {
    const { code, stdout, stderr } = await nera(site, ['build'])
    expect(code, `${stdout}\n${stderr}`).toBe(0)
    const pub = path.join(site, 'public')
    return new Map(listFiles(pub).map((file) => [file, fs.readFileSync(path.join(pub, file))]))
}

describe('the sample pages', () => {
    const pagesDir = path.join(ROOT, 'pages')
    const files = listFiles(pagesDir)
    const front = (file) => frontmatter(path.join(pagesDir, file))
    const body = (file) => read(pagesDir, file).split(/^---$/m).slice(2).join('---')

    it('are the page set of plan D3, each with a layout and without lang or slug (plan D5)', () => {
        expect(files).toEqual(PAGES.map((p) => p.replace(/\.html$/, '.md')).sort())
        for (const file of files) {
            expect(front(file).layout, file).toMatch(/^pages\/\w+\.pug$/)
            expect(front(file), file).not.toHaveProperty('lang')
            expect(front(file), file).not.toHaveProperty('slug')
        }
    })

    it('put the projects on the theme\'s list and gallery views, numbered by order', () => {
        expect(front('projects/index.md').layout).toBe('pages/list.pug')
        PROJECTS.forEach((project, i) => {
            const meta = front(`projects/${project}.md`)
            expect(meta.layout, project).toBe('pages/gallery.pug')
            expect(meta.order, project).toBe(i + 1)
            expect(meta.description, project).toEqual(expect.any(String))
        })
    })

    it('never name the person, so `nera new --name` renames the whole site (plan D1)', () => {
        for (const file of files) {
            expect(read(pagesDir, file), file).not.toMatch(/Linea/)
        }
    })

    it('start their bodies at ##', () => {
        for (const file of files) {
            expect(body(file), file).not.toMatch(/^# /m)
        }
    })

    it('give every image an alt text, and every gallery image a caption', () => {
        for (const file of files) {
            const meta = front(file)
            if (meta.image) {
                expect(meta.image_alt, file).toMatch(/\S/)
                expect(fs.existsSync(path.join(ROOT, 'theme/assets', meta.image)), file).toBe(true)
            }
            for (const [, alt, src, caption] of body(file).matchAll(/!\[([^\]]*)\]\((\S+)(?: "([^"]*)")?\)/g)) {
                expect(alt, `${file} → ${src}`).toMatch(/\S/)
                expect(fs.existsSync(path.join(ROOT, 'theme/assets', src)), `${file} → ${src}`).toBe(true)
                if (meta.layout === 'pages/gallery.pug') expect(caption, `${file} → ${src}`).toMatch(/\S/)
            }
        }
        for (const project of PROJECTS) {
            expect(body(`projects/${project}.md`).match(/^!\[/gm), project).toHaveLength(3)
        }
    })
})

describe('nera new --starter <this repo>', () => {
    it('scaffolds a site that builds, checks and validates clean', async () => {
        await expectCleanBuild(site)
    })

    it('prints the README\'s whole First steps section, naming every placeholder', async () => {
        const { code, stdout: out } = await nera(
            tempDir(), ['new', 'printed', '--starter', ROOT, '--yes', '--no-install'], { root: ROOT })
        expect(code).toBe(0)
        const readme = read(ROOT, 'README.md')
        // The last section: the CLI prints it from its heading to the end.
        const steps = readme.slice(readme.indexOf('\n## First steps\n') + 1).trim()
        expect(steps).toMatch(/^## First steps\n/)
        expect(steps).not.toMatch(/\n#{1,2} /)
        expect(out).toContain(steps)
        for (const placeholder of [
            'origin: https://example.com', '`business:` in `config/app.yaml`',
            'recipient: hello@example.com', 'config/social-media-links.yaml',
            'config/structured-data.yaml', 'pages/imprint.md', 'pages/privacy.md', 'pages/projects/',
            'theme/assets/images/', 'theme/assets/favicon.ico',
        ]) {
            expect(steps, placeholder).toContain(placeholder)
        }
        // No fence: the CLI prints the section raw.
        expect(steps).not.toContain('```')
    })

    it('stays clean with every output rule at error', async () => {
        fs.writeFileSync(path.join(siteStrict, 'config', 'validate.yaml'), STRICT_VALIDATE)
        await expectCleanBuild(siteStrict)
    })

    it('renders every page and the sitemap', () => {
        const pub = path.join(site, 'public')
        for (const file of [...PAGES, 'sitemap.xml', 'robots.txt']) {
            expect(fs.existsSync(path.join(pub, file)), file).toBe(true)
        }
        const sitemap = readPublic(site, 'sitemap.xml')
        for (const page of PAGES) {
            const loc = `<loc>https://example.com/${page}</loc>`
            if (NOINDEX.includes(page)) expect(sitemap, page).not.toContain(loc)
            else expect(sitemap, page).toContain(loc)
        }
        expect(sitemap.match(/<loc>/g)).toHaveLength(PAGES.length - NOINDEX.length)
        expect(readPublic(site, 'robots.txt')).toContain('Sitemap: https://example.com/sitemap.xml')
    })

    it('serves the placeholder favicon, so the browser\'s /favicon.ico request finds a file', () => {
        const built = fs.readFileSync(path.join(site, 'public', 'favicon.ico'))
        expect(built.equals(fs.readFileSync(path.join(ROOT, 'theme', 'assets', 'favicon.ico')))).toBe(true)
        // An ICO header: reserved 0, type 1 (icon), at least one image.
        expect(built.readUInt16LE(0)).toBe(0)
        expect(built.readUInt16LE(2)).toBe(1)
        expect(built.readUInt16LE(4)).toBeGreaterThan(0)
    })

    it('fills the seams: navigation, an eager hero picture, social links and the city', () => {
        const home = readPublic(site, 'index.html')
        expect(home).toContain('<ul class="nav nav--list">')
        expect(home).toContain('<nav class="social-media-links" aria-label="Social media">')
        expect(home).not.toContain('target="_blank"')
        expect(home).toContain('<span class="address__line">Berlin</span>')

        const hero = home.match(/<div class="hero__media">[\s\S]*?<\/picture>/)
        expect(hero).not.toBeNull()
        expect(hero[0]).toContain('<picture>')
        expect(hero[0]).toMatch(/<img class="hero__image" src="\/_img\/hero-[0-9a-f]{8}-\d+\.jpg"/)
        expect(hero[0]).toContain('alt="A black disc inside a thin grey ring beside a dark grey block, above pale grey waves"')
        expect(hero[0]).toContain('loading="eager"')
        expect(sizesOf(hero[0])).toEqual(Array(3).fill(seamSizes('hero-media')))
        // The hero is the home's only image, so nothing on it loads lazily.
        expect(home.match(/<img\b/g)).toHaveLength(1)

        expect(home).toContain('<a class="button" href="/projects/index.html">See the projects</a>')
        expect(home.match(/<li class="card">/g)).toHaveLength(PROJECTS.length)
        // No opening hours and no phone: app.business holds a city and a country.
        expect(home).not.toContain('opening-hours')
        expect(home).not.toContain('href="tel:')
    })

    it('lists exactly the three projects in their order, each as a card with a lazy picture', () => {
        const list = main(site, 'projects/index.html')
        const cards = [...list.matchAll(/<li class="card">([\s\S]*?)<\/li>/g)].map(([, card]) => card)
        expect(cards.map((card) => card.match(/<a class="card__link" href="([^"]+)">/)[1]))
            .toEqual(PROJECTS.map((project) => `/projects/${project}.html`))
        for (const [i, card] of cards.entries()) {
            expect(card, PROJECTS[i]).toMatch(/<div class="card__media">\s*<picture>/)
            expect(card, PROJECTS[i])
                .toMatch(new RegExp(`<img class="card__image" src="/_img/${PROJECTS[i]}-1-[0-9a-f]{8}-\\d+\\.jpg"`))
            expect(card, PROJECTS[i]).toMatch(/ alt="\S[^"]*"/)
            expect(card, PROJECTS[i]).toContain('loading="lazy"')
            // One per <source> and the <img>, all the seam's grid value.
            expect(sizesOf(card), PROJECTS[i]).toEqual(Array(3).fill(seamSizes('card-media')))
            expect(card, PROJECTS[i]).toMatch(/<p class="card__text">\S/)
        }
    })

    it('lays every project\'s captioned images out in the gallery, lazily loaded', () => {
        for (const project of PROJECTS) {
            const page = main(site, `projects/${project}.html`)
            const gallery = page.match(/<div class="page__body gallery">([\s\S]*)<\/div>/)
            expect(gallery, project).not.toBeNull()
            const figures = gallery[1].match(/<figure class="nera-image">[\s\S]*?<\/figure>/g)
            expect(figures, project).toHaveLength(3)
            for (const figure of figures) {
                expect(figure, project).toContain('<picture>')
                expect(figure, project).toMatch(/ alt="\S[^"]*"/)
                expect(figure, project).toContain('loading="lazy"')
                expect(sizesOf(figure), project).toEqual(Array(3).fill(loadYaml(path.join(ROOT, 'config/images.yaml')).sizes))
                expect(figure, project).toMatch(/<figcaption class="nera-image__caption">\S[^<]*<\/figcaption>/)
            }
            expect(page, project).not.toContain('loading="eager"')
        }
    })

    it('renders the contact form with its recipient hidden, its script loaded and the city beside it', () => {
        const contact = main(site, 'contact.html')
        expect(contact).toContain('<form class="contact-form" novalidate data-contact-form>')
        for (const label of ['Your name', 'Your email', 'Message', 'I have read the privacy notice', 'Send message']) {
            expect(contact).toContain(label)
        }
        expect(contact).toContain('<a href="/privacy.html">privacy notice</a>')
        expect(contact).not.toContain('hello@example.com')
        expect(contact).toContain('<script src="/_nera/contact-form.js"></script>')
        expect(contact).toMatch(/<aside class="contact__aside">[\s\S]*<span class="address__line">Berlin<\/span>/)
    })

    it('describes the studio in one JSON-LD block in every page\'s head, matching what the page shows', () => {
        const { name, business } = loadYaml(path.join(site, 'config/app.yaml'))
        const profiles = loadYaml(path.join(site, 'config/social-media-links.yaml')).social_media_links.map((link) => link.href)
        const origin = 'https://example.com'
        // Every page, the galleries and the noindex legal pages included: they
        // all describe the same studio.
        for (const file of PAGES) {
            const page = readPublic(site, file)
            const blocks = jsonLd(page)
            expect(blocks, file).toHaveLength(1)
            expect(page.match(/<head>[\s\S]*<\/head>/)[0], file).toContain(LD_JSON_TAG)

            const { '@context': context, '@graph': graph, ...rest } = blocks[0]
            expect(context, file).toBe('https://schema.org')
            expect(rest, file).toEqual({})
            expect(graph.map((node) => node['@id']), file).toEqual([`${origin}/#entity`, `${origin}/#website`])
            const [entity, website] = graph

            expect(entity, file).toEqual({
                '@id': `${origin}/#entity`,
                '@type': 'ProfessionalService',
                name,
                url: `${origin}/`,
                image: `${origin}/images/hero.jpg`,
                address: {
                    '@type': 'PostalAddress',
                    addressLocality: business.city,
                    addressCountry: business.country,
                },
                sameAs: profiles,
            })
            expect(fs.existsSync(path.join(site, 'public', new URL(entity.image).pathname)), file).toBe(true)

            // The footer shows the city and links the profile on every page.
            expect(page, file).toContain(`<span class="address__line">${entity.address.addressLocality}</span>`)
            for (const href of entity.sameAs) expect(page, file).toContain(`href="${href}"`)

            expect(website, file).toEqual({
                '@id': `${origin}/#website`,
                '@type': 'WebSite',
                name,
                url: `${origin}/`,
                inLanguage: 'en',
                publisher: { '@id': `${origin}/#entity` },
            })
        }
    })

    it('makes no third-party request and ships only the JSON-LD and the contact-form script', () => {
        const pub = path.join(site, 'public')
        const html = listFiles(pub, ['.html'])
        expect(html).toEqual([...PAGES].sort())
        for (const file of html) {
            const page = read(pub, file)
            const scripts = [...page.matchAll(/<script\b[^>]*>/gi)].map(([tag]) => tag)
            // The JSON-LD is data, not code: inline, no src, in every page.
            const expected = file === 'contact.html'
                ? [LD_JSON_TAG, '<script type="application/json" data-contact-config>', '<script src="/_nera/contact-form.js">']
                : [LD_JSON_TAG]
            expect(scripts, file).toEqual(expected)
            expect(page, file)
                .not.toMatch(/<(?:link|img|source|iframe|video|audio)\b[^>]*\s(?:href|src|srcset)="(?:https?:)?\/\//i)
        }
        expect(listFiles(pub, ['.js'])).toEqual(['_nera/contact-form.js'])
        for (const file of listFiles(pub, ['.css'])) {
            expect(read(pub, file), file).not.toMatch(/url\(\s*['"]?(?:https?:)?\/\/|@import/i)
        }
    })

    it('links only to pages and files that exist', () => {
        const pub = path.join(site, 'public')
        for (const file of listFiles(pub, ['.html'])) {
            for (const [, url] of read(pub, file).matchAll(/\s(?:href|src)="(\/[^"#?]*)/g)) {
                expect(fs.existsSync(path.join(pub, url)), `${file} → ${url}`).toBe(true)
            }
            for (const [, set] of read(pub, file).matchAll(/\ssrcset="([^"]*)"/g)) {
                for (const url of set.split(',').map((s) => s.trim().split(/\s+/)[0])) {
                    expect(fs.existsSync(path.join(pub, url)), `${file} → ${url}`).toBe(true)
                }
            }
        }
    })

    it('copies only the starter folders into the site, byte for byte', () => {
        for (const file of [
            'README.md', 'CHANGELOG.md', 'LICENSE', 'eslint.config.js', 'scripts',
            'package-lock.json', 'test', '.github', '.husky', 'plans',
        ]) {
            expect(fs.existsSync(path.join(site, file)), file).toBe(false)
        }
        const entries = STARTER_ENTRIES.filter((e) => fs.existsSync(path.join(ROOT, e)))
        const files = entries.flatMap((e) => listFiles(path.join(ROOT, e)).map((f) => path.join(e, f)))
        expect(files.length).toBeGreaterThan(40)
        for (const file of files) {
            expect(fs.readFileSync(path.join(site, file)).equals(fs.readFileSync(path.join(ROOT, file))), file)
                .toBe(true)
        }
    })

    it('publishes the same files, byte for byte, without config/cms.yaml, which only Nera Pro reads', async () => {
        const file = path.join(site, 'config', 'cms.yaml')
        const schema = fs.readFileSync(file)
        const withSchema = await publishedFiles(site)
        fs.rmSync(file)
        try {
            const without = await publishedFiles(site)
            expect(fs.existsSync(file), 'the build must not bring the file back').toBe(false)
            expect([...without.keys()]).toEqual([...withSchema.keys()])
            expect([...without.keys()]).toEqual(expect.arrayContaining([...PAGES, 'sitemap.xml']))
            // Names, not buffers: a failure lists the files that differ.
            expect([...without].filter(([name, bytes]) => !bytes.equals(withSchema.get(name))).map(([name]) => name))
                .toEqual([])
        } finally {
            // The other tests read the same site.
            fs.writeFileSync(file, schema)
        }
    })

    it('leaves out the scaffold\'s nera:scaffold-default views', () => {
        for (const file of ['theme/views/layouts/layout.pug', 'theme/views/pages/default.pug']) {
            expect(fs.existsSync(path.join(site, file)), file).toBe(false)
        }
    })

    it('keeps the site\'s own CLI entry and adds the theme and the plugins', () => {
        const sitePkg = JSON.parse(read(site, 'package.json'))
        expect(sitePkg.name).toBe('site')
        expect(sitePkg.dependencies).toHaveProperty('@nera-static/nera')
        expect(sitePkg.dependencies).toEqual({
            '@nera-static/nera': sitePkg.dependencies['@nera-static/nera'],
            ...pkg.dependencies,
        })
    })
})

describe(`nera new --starter <this repo> --name "${NEW_NAME}" --lang de`, () => {
    it('sets name and lang and copies the English texts into a de entry', () => {
        const app = read(siteDe, 'config/app.yaml')
        // Quoted: written by --name, not the starter's own unquoted line.
        expect(app).toMatch(/^name: "Studio Kreis & Co"$/m)
        expect(app).toMatch(/^lang: de$/m)
        expect(app).toMatch(/^theme: business$/m)
        expect(parseYaml(app).translations.de).toEqual(parseYaml(app).translations.en)
    })

    it('still builds, checks and validates clean', async () => {
        await expectCleanBuild(siteDe)
        const html = readPublic(siteDe, 'index.html')
        expect(html).toContain('<html lang="de">')
        expect(html).toContain('Studio Kreis &amp; Co</title>')
        // `en` stays beside the copied `de`, but no English page exists: no
        // one-item switch.
        expect(html).not.toContain('lang-switch')
        // Both nodes follow the name --name wrote (config/structured-data.yaml
        // has no entity.name), and the WebSite node follows `lang`.
        const [entity, website] = jsonLd(html)[0]['@graph']
        expect(entity['@id']).toBe('https://example.com/#entity')
        expect(entity.name).toBe(NEW_NAME)
        expect(website['@id']).toBe('https://example.com/#website')
        expect(website.name).toBe(NEW_NAME)
        expect(website.inLanguage).toBe('de')
    })

    it('renders German with the README\'s German texts alone, which cover every English key', async () => {
        const readme = read(ROOT, 'README.md')
        const de = readme.match(/```yaml\n( {4}de:\n[\s\S]*?)```/)[1]
        const app = read(siteDe, 'config/app.yaml')
        // As the README says: replace the copied `de:` entry, keep `en:`.
        fs.writeFileSync(path.join(siteDe, 'config', 'app.yaml'), `${app.split(/^ {4}de:$/m)[0]}${de}`)
        const { translations } = parseYaml(read(siteDe, 'config/app.yaml'))
        expect(Object.keys(translations.de)).toEqual(Object.keys(translations.en))
        for (const [key, text] of Object.entries(translations.de)) {
            // Translated, except where German and English agree.
            if (!['Navigation'].includes(key)) expect(text, key).not.toBe(translations.en[key])
        }

        await expectCleanBuild(siteDe)
        const home = readPublic(siteDe, 'index.html')
        expect(home).not.toContain('lang-switch')
        expect(home).toContain('Zum Inhalt springen')
        expect(home).toContain('aria-label="Hauptnavigation"')
        expect(home).toContain('>Impressum</a>')
        expect(home).toContain('>Datenschutz</a>')

        const contact = readPublic(siteDe, 'contact.html')
        for (const label of [
            'Ihr Name', 'Ihre E-Mail-Adresse', 'Ich habe die Datenschutzerklärung gelesen',
            'Nachricht senden', 'Erzählen Sie mir von Ihrem Projekt',
        ]) {
            expect(contact, label).toContain(label)
        }
        expect(contact).toContain('<a href="/privacy.html">Datenschutzerklärung</a>')
        expect(contact).not.toMatch(/Your name|Send message|privacy notice|Tell me about your project/)
    })
})
