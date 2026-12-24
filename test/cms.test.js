import fs from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { isPlainObject } from '@nera-static/plugin-utils/values'
import { frontmatter, listFiles, loadYaml, parseYaml } from '@nera-static/test-utils'

const ROOT = path.resolve(import.meta.dirname, '..')

// Format v1, as nera-pro reads it (file-service/src/cms.js, types.js). A key
// outside these lists is a typo or a flow-mapping value cut at an unquoted
// comma (`help: a, b` makes `b` a key).
const PAGE_TYPE_KEYS = ['label', 'folder', 'fields']
const FIELD_KEYS = ['label', 'help', 'type', 'entries']
const ENTRY_KEYS = ['label', 'help']
const FITS_TYPE = {
    string: (value) => typeof value === 'string',
    boolean: (value) => typeof value === 'boolean',
    date: (value) => value instanceof Date,
    number: (value) => typeof value === 'number',
    list: (value) => Array.isArray(value) && !value.some(isPlainObject),
    list_of_objects: (value) => Array.isArray(value) && value.every(isPlainObject),
}

// The one mapping among the sample values, for which format v1 has no type.
const UNTYPED_MAPPING = 'hero'

// Texts whose values Nera Pro cannot settle on its own: a comma, as in
// `focus=62,85` or a sentence, may also separate a list.
const AMBIGUOUS_FIELDS = ['image', 'image_alt']

const LIST_LAYOUT = 'pages/list.pug'
const PROJECT_LAYOUT = 'pages/gallery.pug'

const source = fs.readFileSync(path.join(ROOT, 'config', 'cms.yaml'), 'utf-8')
const cms = parseYaml(source)
const pageTypes = Object.entries(cms.page_types)
const fields = pageTypes.flatMap(([key, pageType]) =>
    Object.entries(pageType.fields).map(([name, field]) => ({ name, where: `${key}.${name}`, field })))

const pagesDir = path.join(ROOT, 'pages')
const pages = listFiles(pagesDir, ['.md']).map((file) => ({ file, front: frontmatter(path.join(pagesDir, file)) }))
const foldersOf = (layout) =>
    [...new Set(pages.filter(({ front }) => front.layout === layout).map(({ file }) => path.dirname(file)))]

function expectTexts(where, declaration, keys) {
    expect(isPlainObject(declaration), where).toBe(true)
    for (const key of Object.keys(declaration)) expect(keys, `${where} key`).toContain(key)
    expect(declaration.label, `${where}.label`).toEqual(expect.stringMatching(/\S/))
    if ('help' in declaration) expect(declaration.help, `${where}.help`).toEqual(expect.stringMatching(/\S/))
}

describe('config/cms.yaml', () => {
    it('says that only Nera Pro reads it, and declares format version 1 first', () => {
        expect(source.split('\n')[0]).toBe('# Read by Nera Pro only; Nera ignores this file.')
        expect(Object.keys(cms)).toEqual(['version', 'page_types'])
        expect(cms.version).toBe(1)
    })

    it('declares exactly the layouts of the sample pages', () => {
        expect(pages.length).toBeGreaterThan(0)
        expect(Object.keys(cms.page_types).sort()).toEqual([...new Set(pages.map(({ front }) => front.layout))].sort())
    })

    it('keys every page type by a view of the installed theme', () => {
        const { theme } = loadYaml(path.join(ROOT, 'config', 'app.yaml'))
        const views = path.join(ROOT, 'node_modules', '@nera-static', `theme-${theme}`, 'views')
        for (const [layout] of pageTypes) expect(fs.existsSync(path.join(views, layout)), layout).toBe(true)
    })

    it('puts new projects, and no other page type, into the folder of the list page', () => {
        const folders = pageTypes.filter(([, pageType]) => 'folder' in pageType)
            .map(([key, { folder }]) => [key, folder])
        expect(folders).toEqual([[PROJECT_LAYOUT, 'projects']])
        expect(foldersOf(LIST_LAYOUT)).toEqual(['projects'])
        expect(foldersOf(PROJECT_LAYOUT)).toEqual(['projects'])
    })

    it('labels every page type, field and entry, with known keys and types only', () => {
        for (const [key, pageType] of pageTypes) {
            expectTexts(key, pageType, PAGE_TYPE_KEYS)
            expect(isPlainObject(pageType.fields), `${key}.fields`).toBe(true)
        }
        for (const { where, field } of fields) {
            expectTexts(where, field, FIELD_KEYS)
            if ('type' in field) expect(Object.keys(FITS_TYPE), `${where}.type`).toContain(field.type)
        }
    })

    it('gives every list_of_objects field its entries, and no other field', () => {
        for (const { where, field } of fields) {
            expect('entries' in field, `${where}.entries`).toBe(field.type === 'list_of_objects')
            if (!('entries' in field)) continue
            expect(Object.keys(field.entries).length, `${where}.entries`).toBeGreaterThan(0)
            for (const [name, entry] of Object.entries(field.entries)) {
                expectTexts(`${where}.entries.${name}`, entry, ENTRY_KEYS)
            }
        }
    })

    it('types the texts whose comma could pass for a list as string', () => {
        const ambiguous = fields.filter(({ name }) => AMBIGUOUS_FIELDS.includes(name))
        expect(ambiguous.length).toBeGreaterThan(0)
        for (const { where, field } of ambiguous) expect(field.type, where).toBe('string')
    })

    it('explains on a project\'s card image how the gallery\'s pictures are written', () => {
        const { help } = cms.page_types[PROJECT_LAYOUT].fields.image
        // The form plugin-images turns into a figure, which the theme lays out as the grid.
        expect(help).toMatch(/!\[[^\]]+\]\(\/images\/[\w-]+\.jpg "[^"]+"\)$/)
    })

    it('declares every key the sample pages write, with a type its value fits', () => {
        for (const { file, front } of pages) {
            const declared = cms.page_types[front.layout].fields
            for (const [key, value] of Object.entries(front)) {
                if (key === 'layout') continue
                const where = `${file}: ${key}`
                const field = declared[key]
                expect(field, where).toBeDefined()
                if (key === UNTYPED_MAPPING) {
                    expect(field.type, where).toBeUndefined()
                    expect(isPlainObject(value), where).toBe(true)
                    continue
                }
                expect(FITS_TYPE[field.type ?? 'string'](value), where).toBe(true)
                if (field.type !== 'list_of_objects') continue
                for (const entry of value) {
                    for (const name of Object.keys(entry)) expect(field.entries, where).toHaveProperty(name)
                }
            }
        }
    })
})
