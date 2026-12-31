// @ts-nocheck
import { readdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import { loadPlayoffStatsFromDisk } from '$lib/server/playerStats.js'
import { formatFinnishDateWithRelative } from '$lib/utils/dateUtils.js'
import { isCompletedGame } from '$lib/utils/gameStateHelpers.mjs'
import { fiGames } from '$lib/utils/finnishPlural.js'

export const prerender = true

function formatLocalDate(date) {
    const year = date.getFullYear()
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const day = String(date.getDate()).padStart(2, '0')
    return `${year}-${month}-${day}`
}

function buildDateLabel(value) {
    if (!value) {
        return 'valitulle päivälle'
    }

    const { formatted, relative } = formatFinnishDateWithRelative(value, {
        showYear: true,
        showWeekday: true,
        longFormat: false,
    })

    return relative ? `${relative} (${formatted})` : formatted
}

async function getGameDates(gamesDir) {
    const files = await readdir(gamesDir)
    const dates = []
    let latestCompletedDate = ''

    for (const file of files.filter((name) => name.endsWith('.json')).sort()) {
        const content = await readFile(join(gamesDir, file), 'utf-8')
        const data = JSON.parse(content)
        if (data.games?.length > 0) {
            const date = file.replace('.json', '')
            dates.push(date)
            if (data.games.some((game) => isCompletedGame(game.gameState)))
                latestCompletedDate = date
        }
    }

    return { dates, latestCompletedDate }
}

async function loadGameData(gamesDir, date) {
    if (!date) return null
    const content = await readFile(join(gamesDir, `${date}.json`), 'utf-8')
    return JSON.parse(content)
}

function buildSeo(data, date) {
    const gameCount = data?.games?.length || 0
    const playerCount = data?.total_players ?? data?.players?.length ?? 0
    const dateLabel = buildDateLabel(date)
    const summary =
        gameCount > 0 ? `${fiGames(gameCount)} ${dateLabel}` : `Ei otteluita ${dateLabel}`
    const playerText =
        playerCount > 0
            ? `Seuraa ${playerCount} suomalaisen NHL-tilastoja.`
            : 'Seuraa suomalaisten NHL-matkaa.'

    return {
        date,
        dateLabel,
        gameCount,
        playerCount,
        summary,
        titleSuffix: summary,
        description: `${summary}. ${playerText} Päivän ottelut, pisteet ja onnistumiset.`,
    }
}

/** @type {import('./$types').PageServerLoad} */
export async function load() {
    const gamesDir = join(process.cwd(), 'static', 'data', 'prepopulated', 'games')
    const playoffStats = await loadPlayoffStatsFromDisk()

    let upcomingGames = []
    try {
        const content = await readFile(
            join(process.cwd(), 'static', 'data', 'upcoming-finnish-games.json'),
            'utf-8'
        )
        upcomingGames = JSON.parse(content).games || []
    } catch {
        // The empty state can fall back to game files if the schedule is unavailable.
    }

    let breaks = []
    try {
        const breaksContent = await readFile(
            join(process.cwd(), 'static', 'data', 'breaks.json'),
            'utf-8'
        )
        breaks = JSON.parse(breaksContent)
    } catch {
        // breaks.json may not exist yet
    }

    try {
        const { dates, latestCompletedDate } = await getGameDates(gamesDir)
        const today = formatLocalDate(new Date())
        const yesterday = new Date()
        yesterday.setDate(yesterday.getDate() - 1)
        const yesterdayDate = formatLocalDate(yesterday)

        const initialDate = dates.includes(yesterdayDate)
            ? yesterdayDate
            : latestCompletedDate ||
              dates.filter((date) => date <= today).at(-1) ||
              dates.at(-1) ||
              ''

        const gameData = await loadGameData(gamesDir, initialDate)

        return {
            initialDate,
            latestCompletedDate,
            seo: buildSeo(gameData, initialDate),
            playoffStats,
            breaks,
            upcomingGames,
        }
    } catch (error) {
        console.warn('Could not load homepage SEO data:', error)
        return {
            initialDate: '',
            seo: buildSeo(null, ''),
            playoffStats,
            breaks,
            upcomingGames,
        }
    }
}
