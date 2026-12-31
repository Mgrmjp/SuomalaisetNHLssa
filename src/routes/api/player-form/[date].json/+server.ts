import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { error, json } from '@sveltejs/kit'
import { building } from '$app/environment'
import { createFormTracker, type PlayerForm } from '$lib/server/playerForm'
import { createProfileIndex } from '$lib/server/playerProfiles.js'
import { loadRosterLookupFromDisk } from '$lib/server/playerStats.js'
import type { RequestHandler, EntryGenerator } from './$types'

export const prerender = true
const dir = join(process.cwd(), 'static/data/prepopulated/games')

async function dates() {
    return (await readdir(dir))
        .filter((file) => /^\d{4}-\d{2}-\d{2}\.json$/.test(file))
        .sort()
        .map((file) => file.slice(0, 10))
}
export const entries: EntryGenerator = async () => (await dates()).map((date) => ({ date }))

async function buildIndex() {
    const profiles = createProfileIndex(loadRosterLookupFromDisk())
    const slugs = new Map<string, string>()
    for (const [slug, player] of profiles.bySlug) slugs.set(String(player.playerId), slug)
    const track = createFormTracker(slugs)
    const index = new Map<string, PlayerForm>()
    for (const date of await dates()) {
        const snapshot = JSON.parse(await readFile(join(dir, `${date}.json`), 'utf8'))
        index.set(date, track(snapshot))
    }
    return index
}

// Share one chronological pass across all prerendered dates.
let index: ReturnType<typeof buildIndex> | undefined
export const GET: RequestHandler = async ({ params }) => {
    if (!building || !index) index = buildIndex()
    const result = (await index).get(params.date)
    if (!result) error(404, 'Päivää ei löydy')
    return json(result)
}
