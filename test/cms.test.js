import path from 'node:path'
import { describe, expect, it } from 'vitest'
import { frontmatter, listFiles, loadYaml } from '@nera-static/test-utils'
import { cmsSuite } from '@nera-static/test-utils/cms'

const ROOT = path.resolve(import.meta.dirname, '..')
const CMS_FILE = path.join(ROOT, 'config/cms.yaml')
const pagesDir = path.join(ROOT, 'pages')
const { theme } = loadYaml(path.join(ROOT, 'config/app.yaml'))

const LIST_LAYOUT = 'pages/list.pug'
const PROJECT_LAYOUT = 'pages/gallery.pug'

cmsSuite({
    file: CMS_FILE,
    pages: pagesDir,
    views: [path.join(ROOT, `node_modules/@nera-static/theme-${theme}/views`)],
    folders: { [PROJECT_LAYOUT]: 'projects' },
    listLayout: LIST_LAYOUT,
    // The comma in `focus=62,85` or in a sentence may also separate a list.
    stringFields: ['image', 'image_alt'],
    untypedMappings: ['hero'],
})

describe('config/cms.yaml and the sample projects', () => {
    it('keeps the projects and their list page in projects/ only, where "New page" opens', () => {
        const pages = listFiles(pagesDir, ['.md'])
            .map((file) => ({ dir: path.dirname(file), layout: frontmatter(path.join(pagesDir, file)).layout }))
        for (const wanted of [LIST_LAYOUT, PROJECT_LAYOUT]) {
            const dirs = pages.filter(({ layout }) => layout === wanted).map(({ dir }) => dir)
            expect([...new Set(dirs)], wanted).toEqual(['projects'])
        }
    })

    it('explains on a project\'s card image how the gallery\'s pictures are written', () => {
        const { help } = loadYaml(CMS_FILE).page_types[PROJECT_LAYOUT].fields.image
        // The form plugin-images turns into a figure, which the theme lays out as the grid.
        expect(help).toMatch(/!\[[^\]]+\]\(\/images\/[\w-]+\.jpg "[^"]+"\)$/)
    })
})
