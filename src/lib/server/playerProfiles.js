import { correctFullName, nameToSlug } from '$lib/utils/finnishNameUtils.js'

/** @param {any} player */
export function getRosterName(player) {
    const first = player.firstName?.default || ''
    const last = player.lastName?.fi || player.lastName?.default || ''
    return correctFullName(`${first} ${last}`.trim() || player.name)
}

/** @param {Record<string, any>} roster */
export function createProfileIndex(roster) {
    const byId = new Map()
    const bySlug = new Map()
    const aliases = new Map()
    for (const player of Object.values(roster)) {
        const slug = nameToSlug(getRosterName(player))
        if (bySlug.has(slug)) aliases.set(slug, bySlug.get(slug))
        else bySlug.set(slug, player)
    }
    for (const slug of aliases.keys()) bySlug.delete(slug)
    for (const player of Object.values(roster)) {
        const base = nameToSlug(getRosterName(player))
        const slug = aliases.has(base) ? `${base}-${player.playerId}` : base
        byId.set(String(player.playerId), slug)
        bySlug.set(slug, player)
    }
    /** @param {any} player */
    function slugFor(player) {
        return (
            byId.get(String(player.playerId)) ??
            nameToSlug(player.skaterFullName || player.goalieFullName)
        )
    }
    return { bySlug, aliases, slugFor }
}
