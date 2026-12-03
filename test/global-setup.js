// Scaffold the sites the tests read once per run, before any test file, and
// hand their paths to them (`inject('sites')`). Their temporary folders are
// removed afterwards.
import fs from 'node:fs'
import path from 'node:path'
import { scaffoldStarter } from '@nera-static/test-utils'

const ROOT = path.resolve(import.meta.dirname, '..')

// A name other than the starter's own "Studio Linea", so the assertions prove
// --name renamed the site, and with an `&` that YAML and HTML must escape.
export const NEW_NAME = 'Studio Kreis & Co'

// Each site: the extra `nera new` arguments.
const SITES = {
    site: [],
    siteStrict: [],
    siteDe: ['--name', NEW_NAME, '--lang', 'de'],
}

const sites = {}

export async function setup(project) {
    for (const [name, args] of Object.entries(SITES)) {
        sites[name] = await scaffoldStarter(ROOT, name, args)
    }
    project.provide('sites', sites)
}

export function teardown() {
    for (const site of Object.values(sites)) {
        fs.rmSync(path.dirname(site), { recursive: true, force: true })
    }
}
