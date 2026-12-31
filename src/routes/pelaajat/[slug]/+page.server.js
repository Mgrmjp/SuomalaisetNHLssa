import { error, redirect } from '@sveltejs/kit'
import { base } from '$app/paths'
import { nameToSlug } from '$lib/utils/finnishNameUtils.js'
import { createProfileIndex, getRosterName } from '$lib/server/playerProfiles.js'
import { loadOffseasonMovesFromDisk } from '$lib/server/offseasonMoves.js'
import {
    fetchRegularSeasonStats,
    getCurrentSeasonId,
    getRosterPath,
    getStatsUpdatedAt,
    loadRegularSeasonStatsFromDisk,
    loadRosterLookupFromDisk,
    mergeRosterInfo,
    readJsonFileSync,
} from '$lib/server/playerStats.js'
import { calculateAge } from '$lib/utils/dateUtils.js'
import { sanitizeImageUrl } from '$lib/utils/playerHeadshots.js'

const PLAYER_SLUG_PATTERN = /^[a-z0-9-]{1,100}$/i
const NUMERIC_SLUG_PATTERN = /^\d+$/

/** @param {any} player */
function rosterToPlayer(player) {
    const team = player.currentTeam || player.lastTeam || 'NHL'

    return {
        ...player,
        name: getRosterName(player),
        skaterFullName: player.position === 'G' ? undefined : getRosterName(player),
        goalieFullName: player.position === 'G' ? getRosterName(player) : undefined,
        teamAbbrevs: team,
        positionCode: player.position,
        jerseyNumber: player.sweaterNumber,
        headshot: sanitizeImageUrl(player.headshot),
        age: player.birthDate ? calculateAge(player.birthDate) : undefined,
        hasSeasonStats: false,
        isRosterProfile: true,
    }
}

/**
 * @param {any} movesData
 * @param {any} player
 * @param {string} slug
 */
function getLatestPlayerMove(movesData, player, slug) {
    const playerId =
        player?.playerId === undefined || player?.playerId === null ? '' : String(player.playerId)
    const moves = /** @type {any[]} */ (Array.isArray(movesData?.moves) ? movesData.moves : [])

    return (
        moves
            .filter((move) =>
                move.playerId != null
                    ? String(move.playerId) === playerId
                    : move.playerSlug === slug
            )
            .sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] || null
    )
}

/**
 * @param {any} player
 * @param {any | null} move
 */
function applyLatestMove(player, move) {
    if (!move?.newTeam) return player

    return {
        ...player,
        currentTeam: move.newTeam,
        profileTeamAbbrev: move.newTeam,
        previousTeamAbbrev: move.oldTeam,
        latestMove: move,
    }
}

/** @type {import('./$types').PageServerLoad} */
export async function load({ params, fetch }) {
    const { slug } = params
    const normalizedSlug = slug.toLowerCase()
    const numericPlayerId =
        NUMERIC_SLUG_PATTERN.test(normalizedSlug) && normalizedSlug.length <= 10
            ? parseInt(normalizedSlug, 10)
            : null

    if (!PLAYER_SLUG_PATTERN.test(slug)) {
        throw error(404, 'Pelaajaa ei löytynyt')
    }

    const seasonId = getCurrentSeasonId()
    const rosterData = loadRosterLookupFromDisk()
    const profiles = createProfileIndex(rosterData)
    const legacy = profiles.aliases.get(normalizedSlug)
    if (legacy) redirect(308, `${base}/pelaajat/${profiles.slugFor(legacy)}/`)
    const rosterPlayer =
        numericPlayerId === null
            ? profiles.bySlug.get(normalizedSlug)
            : rosterData[String(numericPlayerId)]
    const offseasonMoves = await loadOffseasonMovesFromDisk()
    let statsUpdatedAt = null
    /** @type {any[]} */
    let allPlayers = []
    try {
        const { skaters, goalies } = loadRegularSeasonStatsFromDisk(seasonId)
        allPlayers = [...skaters, ...goalies]
        statsUpdatedAt = getStatsUpdatedAt(seasonId, ['skaters', 'goalies'])
    } catch {
        try {
            const { skaters, goalies } = await fetchRegularSeasonStats(fetch, seasonId)
            allPlayers = [...skaters, ...goalies]
            statsUpdatedAt = new Date().toISOString()
        } catch {
            if (!rosterPlayer) error(500, 'Pelaajatietojen lataus epäonnistui')
        }
    }

    const playerId = numericPlayerId ?? rosterPlayer?.playerId
    let player = allPlayers.find((p) =>
        playerId != null
            ? String(p.playerId) === String(playerId)
            : nameToSlug(p.skaterFullName || p.goalieFullName) === normalizedSlug
    )
    if (!player) {
        if (!rosterPlayer) error(404, 'Pelaajaa ei löytynyt')
        const profile = rosterToPlayer(rosterPlayer)
        return {
            player: applyLatestMove(
                profile,
                getLatestPlayerMove(offseasonMoves, profile, normalizedSlug)
            ),
            sameTeamPlayers: [],
            seasonId,
            slug,
            updatedAt: null,
        }
    }

    // Augment with roster data (birthDate, height, weight etc)
    try {
        const [augmentedPlayer] = mergeRosterInfo([player], rosterData)
        player = augmentedPlayer || player

        const rosterInfo = player.playerId
            ? /** @type {any} */ (rosterData[String(player.playerId)])
            : null
        if (rosterInfo) {
            const rosterName = getRosterName(rosterInfo)
            player.name = rosterName
            if ((player.positionCode || rosterInfo.position) === 'G') {
                player.goalieFullName = rosterName
            } else {
                player.skaterFullName = rosterName
            }
            player.jerseyNumber = player.jerseyNumber ?? rosterInfo.sweaterNumber
            player.currentTeam = rosterInfo.currentTeam ?? player.currentTeam
        }

        player = applyLatestMove(
            player,
            getLatestPlayerMove(offseasonMoves, player, normalizedSlug)
        )
        player.headshot = sanitizeImageUrl(player.headshot || '') || player.headshot
    } catch (rosterError) {
        console.warn('Failed to load roster info for augmentation:', rosterError)
    }

    if (player) {
        player.hasSeasonStats = true
    }

    // Get other players from the same team for related content
    const sameTeamPlayers = allPlayers
        .filter((p) => p.teamAbbrevs === player.teamAbbrevs && p.playerId !== player.playerId)
        .slice(0, 6)
        .map((p) => ({ ...p, profileSlug: profiles.slugFor(p) }))

    return {
        player,
        sameTeamPlayers,
        seasonId,
        slug,
        updatedAt: statsUpdatedAt,
    }
}

/** @type {import('./$types').EntryGenerator} */
export function entries() {
    const profiles = createProfileIndex(readJsonFileSync(getRosterPath()))
    return [...profiles.bySlug.keys(), ...profiles.aliases.keys()].map((slug) => ({ slug }))
}

export const prerender = true
