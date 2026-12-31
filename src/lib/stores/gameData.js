// @ts-nocheck
import { derived, get, readonly, writable } from 'svelte/store'

import { getResultsForDate } from '$lib/services/dataService.js'
import { StandingsService } from '$lib/services/standingsService.js'
import { formatDate as formatDateUtil, isHistoricalDate } from '$lib/utils/dateUtils.js'
import logger from '$lib/utils/logger.js'

// Simple date formatting function
export const formatDate = formatDateUtil

// Simple browser check that works in test environment
const browser = typeof window !== 'undefined'

// Store for dynamically loaded available dates
const availableDatesStore = writable([])
// Only dates backed by game files; availableDates also includes calendar breaks.
export const prepopulatedDates = readonly(availableDatesStore)
let availableDatesFetchedAt = 0
let datesFetchInFlight = false
const DATES_REFRESH_INTERVAL = 5 * 60 * 1000

import { base } from '$app/paths'

const breaksStore = writable([])
export const breaks = readonly(breaksStore)

async function fetchBreaks() {
    try {
        const response = await fetch(`${base}/data/breaks.json`)
        if (response.ok) {
            const data = await response.json()
            breaksStore.set(data)
            logger.debug(`📅 Loaded ${data.length} schedule breaks`)
        }
    } catch (error) {
        logger.warn('Failed to load breaks:', error)
    }
}

async function fetchAvailableDatesFromManifest() {
    try {
        const response = await fetch(`${base}/data/games_manifest.json?refresh=${Date.now()}`, {
            cache: 'no-store',
        })
        if (!response.ok) return []

        const manifest = await response.json()
        return Array.isArray(manifest?.games)
            ? manifest.games.filter((date) => typeof date === 'string').sort()
            : []
    } catch (_error) {
        return []
    }
}

async function fetchAvailableDates() {
    if (datesFetchInFlight || Date.now() - availableDatesFetchedAt < DATES_REFRESH_INTERVAL) return
    datesFetchInFlight = true

    try {
        try {
            // Try server API first (for dev mode or prerendered static API)
            const response = await fetch(`${base}/api/available-dates?refresh=${Date.now()}`, {
                cache: 'no-store',
            })
            if (response.ok) {
                const dates = await response.json()
                if (Array.isArray(dates) && dates.length > 0) {
                    availableDatesStore.set(dates)
                    availableDatesFetchedAt = Date.now()
                    logger.debug(`📅 Loaded ${dates.length} available game dates from API`)
                    return
                }
            }
        } catch (_error) {
            logger.debug('API not available, using fallback dates...')
        }

        const manifestDates = await fetchAvailableDatesFromManifest()
        if (manifestDates.length > 0) {
            availableDatesStore.set(manifestDates)
            availableDatesFetchedAt = Date.now()
            logger.debug(
                `📅 Loaded ${manifestDates.length} available game dates from manifest fallback`
            )
        }
    } finally {
        datesFetchInFlight = false
    }
}

// Initialization is explicit (see initializeGameData); nothing starts at import time.

// Combine available dates with break dates so users can navigate to breaks
export const availableDates = derived(
    [availableDatesStore, breaksStore],
    ([$availableDates, $breaks]) => {
        const breakDates = []
        if ($breaks && $breaks.length > 0) {
            for (const b of $breaks) {
                const current = new Date(b.startDate)
                const end = new Date(b.endDate)
                while (current <= end) {
                    breakDates.push(current.toISOString().split('T')[0])
                    current.setDate(current.getDate() + 1)
                }
            }
        }

        // Merge and deduplicate
        const uniqueDates = new Set([...$availableDates, ...breakDates])
        return Array.from(uniqueDates).sort()
    }
)

// Earliest and latest dates (derived from available dates)
export const earliestPrepopulatedDate = derived(
    availableDates,
    ($availableDates) => $availableDates[0] || '2025-09-30'
)
export const latestPrepopulatedDate = derived(
    availableDates,
    ($availableDates) => $availableDates[$availableDates.length - 1] || '2026-01-03'
)

// Type definitions
/**
 * @typedef {Object} Player
 * @property {string} name
 * @property {string} team
 * @property {string} team_full
 * @property {string} position
 * @property {number} goals
 * @property {number} assists
 * @property {number} points
 * @property {number} penalty_minutes
 * @property {string} opponent
 * @property {string} opponent_full
 * @property {string} game_score
 * @property {string} game_result
 */

// Current date (dynamic for European audience to show last night's NHL games)
// Use a store to ensure currentDate is always reactive
export const currentDate = writable(new Date())

// Yesterday's date in YYYY-MM-DD format
export const yesterdayDate = derived(currentDate, ($currentDate) => {
    const yesterday = new Date($currentDate)
    yesterday.setDate(yesterday.getDate() - 1)
    return formatDate(yesterday)
})

// Memory Management: Store interval ID for cleanup
let currentDateInterval = null
let initialized = false
let latestCompletedDate = ''

/**
 * Start date loading and the minute-based refresh cycle.
 * Owned by the dashboard; safe to call repeatedly. Returns a cleanup
 * function that stops the timers and allows re-initialization.
 * @returns {() => void}
 */
export function initializeGameData(completedDate = '', initialBreaks = null) {
    if (!browser || initialized) return () => {}
    initialized = true
    latestCompletedDate = completedDate
    currentDate.set(new Date())

    if (Array.isArray(initialBreaks)) breaksStore.set(initialBreaks)
    else fetchBreaks()
    fetchAvailableDates()

    // Keep currentDate current and refresh visible results every minute
    currentDateInterval = setInterval(() => {
        currentDate.set(new Date())
        refreshWhenVisible()
    }, 60000)
    document.addEventListener('visibilitychange', refreshWhenVisible)

    return cleanupGameData
}

function refreshWhenVisible() {
    if (document.visibilityState === 'visible') {
        const date = get(selectedDateStore)
        if (followsYesterday || get(errorStore) || !isHistoricalDate(date)) refreshSelectedDate()
        fetchAvailableDates()
    }
}

/** Stop timers and listeners so the module can be re-initialized later. */
export function cleanupGameData() {
    if (currentDateInterval) {
        clearInterval(currentDateInterval)
        currentDateInterval = null
    }
    if (browser) document.removeEventListener('visibilitychange', refreshWhenVisible)
    initialized = false
    resultsRequestId++
    isLoadingStore.set(false)
}

// Core stores
const selectedDateStore = writable('')
const isLoadingStore = writable(false)
const errorStore = writable(/** @type {string|null} */ (null))
const refreshErrorStore = writable(/** @type {string|null} */ (null))

// Public readonly stores
export const selectedDate = readonly(selectedDateStore)
const fallbackDateStore = writable('')
export const fallbackDate = readonly(fallbackDateStore)
export const isLoading = readonly(isLoadingStore)
export const error = readonly(errorStore)
export const refreshError = readonly(refreshErrorStore)
// Re-export currentDate as readonly for external use
export { currentDate as currentDateReadOnly }

// Note: Data is loaded from prepopulated JSON files - no API calls

export const players = writable(/** @type {Player[]} */ ([]))
export const games = writable(
    /** @type {{ games: any[], findGameById: (id: number) => any }} */ ({
        games: [],
        findGameById: () => null,
    })
)

// Derived store for checking if selected date is in a break
export const currentBreak = derived([selectedDate, breaks], ([$selectedDate, $breaks]) => {
    if (!$selectedDate || !$breaks || $breaks.length === 0) return null

    return $breaks.find((b) => $selectedDate >= b.startDate && $selectedDate <= b.endDate) || null
})

// Derived store for display date with formatting - European friendly
export const displayDate = derived([selectedDate, currentDate], ([$selectedDate, $currentDate]) => {
    if (!$selectedDate) return ''

    const date = new Date(`${$selectedDate}T00:00:00`)
    const day = String(date.getDate()).padStart(2, '0')
    const month = String(date.getMonth() + 1).padStart(2, '0')
    const year = date.getFullYear()
    let displayText = `${day}.${month}.${year}`

    // Add European-friendly date indicators
    const today = formatDate($currentDate)
    const yesterday = new Date($currentDate)
    yesterday.setDate(yesterday.getDate() - 1)
    const yesterdayStr = formatDate(yesterday)

    if ($selectedDate === today) {
        displayText += ' (Tänä iltana)'
    } else if ($selectedDate === yesterdayStr) {
        displayText += ' (Viime yönä)'
    }

    return displayText
})

// Store for calendar view visibility
export const showCalendarView = writable(false)

// Standings stores
const selectedViewStore = writable('players') // 'players' | 'standings' | 'roster'
const standingsStore = writable({})
const standingsLoadingStore = writable(false)

// Public readonly stores for standings
export const selectedView = readonly(selectedViewStore)
export const standings = readonly(standingsStore)
export const standingsLoading = readonly(standingsLoadingStore)

// Prospects store
const prospectsStore = writable([])
const prospectsLoadingStore = writable(false)
export const prospects = readonly(prospectsStore)
export const prospectsLoading = readonly(prospectsLoadingStore)

// Draft Rankings store
const draftRankingsStore = writable({ year: 2026, sources: [] })
export const draftRankings = readonly(draftRankingsStore)

export async function loadProspects() {
    prospectsLoadingStore.set(true)
    try {
        const [prospectsRes, rankingsRes] = await Promise.all([
            fetch(`${base}/data/finnish_prospects.json`),
            fetch(`${base}/data/finnish_draft_rankings.json`),
        ])

        if (prospectsRes.ok) {
            const data = await prospectsRes.json()
            prospectsStore.set(data)
            logger.debug(`Loaded ${data.length} prospects`)
        }

        if (rankingsRes.ok) {
            const rankings = await rankingsRes.json()
            draftRankingsStore.set(rankings)
            logger.debug(
                `Loaded draft rankings for ${rankings.year} with ${rankings.sources?.length || 0} sources`
            )
        }
    } catch (error) {
        logger.error('Failed to load prospects data:', error)
    } finally {
        prospectsLoadingStore.set(false)
    }
}

// Standings service instance
const standingsService = new StandingsService()

// Function to set the current view
export function setView(view) {
    if (view === 'players' || view === 'standings' || view === 'roster') {
        selectedViewStore.set(view)
    }
}

/**
 * Load standings data
 * @param {{ force?: boolean }} options - Bypass the deployed snapshot cache
 * @returns {Promise<object>} Standings data
 */
export const standingsMetadata = writable(null)

export async function loadStandings(options = {}) {
    standingsLoadingStore.set(true)

    try {
        const { conferences, metadata } = await standingsService.loadLatest(options)
        standingsStore.set(conferences)
        standingsMetadata.set(metadata)
        logger.success('Standings loaded successfully')
        return conferences
    } catch (error) {
        logger.error('Error loading standings:', error)
        throw error
    } finally {
        standingsLoadingStore.set(false)
    }
}

/**
 * Reload the latest deployed official standings snapshot
 * @returns {Promise<object>} Updated standings data
 */
export async function refreshStandings() {
    return await loadStandings({ force: true })
}

// Store for active button state - optimized
export const activeButton = derived(
    [selectedDate, currentDate],
    ([$selectedDate, $currentDate]) => {
        const today = formatDate($currentDate)
        const yesterday = new Date($currentDate)
        yesterday.setDate(yesterday.getDate() - 1)
        const yesterdayStr = formatDate(yesterday)

        if ($selectedDate === today) return 'today'
        if ($selectedDate === yesterdayStr) return 'yesterday'
        return ''
    }
)

// Store for statistics
export const playerStats = derived([players], ([$players]) => {
    if (!$players || $players.length === 0) {
        return {
            totalPlayers: 0,
            totalGoals: 0,
            totalAssists: 0,
            totalPoints: 0,
        }
    }

    return $players.reduce(
        /** @param {{totalPlayers: number, totalGoals: number, totalAssists: number, totalPoints: number}} stats */
        /** @param {Player} player */
        (stats, player) => {
            stats.totalPlayers++
            stats.totalGoals += player.goals || 0
            stats.totalAssists += player.assists || 0
            stats.totalPoints += player.points || 0
            return stats
        },
        {
            totalPlayers: 0,
            totalGoals: 0,
            totalAssists: 0,
            totalPoints: 0,
        }
    )
})

/**
 * Load players for a specific date
 * @param {string} date - Date in YYYY-MM-DD format
 * @returns {Promise<Player[]>} Array of players
 */
let resultsRequestId = 0
let refreshInFlight = false
let followsYesterday = false

/** Whether the selected date follows the automatic yesterday default. */
export function followsDefaultDate() {
    return followsYesterday
}

export async function loadPlayersForDate(date, { background = false } = {}) {
    if (!date) {
        players.set([])
        return []
    }

    // Validate that we're loading data for the currently selected date
    const currentSelectedDate = get(selectedDateStore)

    if (currentSelectedDate && currentSelectedDate !== date) {
        console.warn(
            `⚠️ Skipping UI update for ${date} because selected date is ${currentSelectedDate}`
        )
        return []
    }

    logger.debug(`📊 Loading players for UI display for date: ${date}`)

    const requestId = ++resultsRequestId
    if (!background) isLoadingStore.set(true)
    if (!background) errorStore.set(null)

    try {
        const { players: fetchedPlayers, games: gamesData } = await getResultsForDate(date)
        // Navigation or a newer request may have overtaken this response.
        if (date !== get(selectedDateStore) || requestId !== resultsRequestId) return []

        // Update the players store
        players.set(fetchedPlayers)

        // Update the games store
        games.set(gamesData)
        errorStore.set(null)
        refreshErrorStore.set(null)

        logger.success(
            `Loaded ${fetchedPlayers.length} players and ${gamesData.games.length} games for ${date}`
        )

        return fetchedPlayers
    } catch (err) {
        if (date !== get(selectedDateStore) || requestId !== resultsRequestId) return []
        if (
            err.status === 404 &&
            followsYesterday &&
            !background &&
            latestCompletedDate &&
            latestCompletedDate < date &&
            !get(currentBreak)
        ) {
            return await setDate(latestCompletedDate, { followYesterday: true, fallback: true })
        }
        if (background) {
            logger.warn('Results refresh failed; retaining the last results:', err)
        } else {
            logger.error('Error loading player data:', err)
        }

        // Provide more specific error messages based on the error type
        let errorMessage = 'Pelaajatilastojen lataaminen epäonnistui. Yritä uudelleen.'

        if (err.message?.includes('fetch')) {
            errorMessage = 'Ottelutietojen lataaminen epäonnistui. Yritä uudelleen.'
        }

        if (background) refreshErrorStore.set(errorMessage)
        else errorStore.set(errorMessage)
        return []
    } finally {
        if (requestId === resultsRequestId) isLoadingStore.set(false)
    }
}

// Function to set date and load data
/**
 * @param {string} date
 * @returns {Promise<Player[]>}
 */
export async function setDate(date, { followYesterday = false, fallback = false } = {}) {
    fallbackDateStore.set(fallback ? date : '')
    followsYesterday = followYesterday
    if (date !== get(selectedDateStore)) {
        players.set([])
        games.set({ games: [], findGameById: () => null })
        refreshErrorStore.set(null)
    }
    selectedDateStore.set(date)
    return await loadPlayersForDate(date)
}

/** Refresh silently, preserving historical selections and existing results on failure. */
export async function refreshSelectedDate() {
    if (refreshInFlight || get(isLoadingStore) || !get(selectedDateStore)) return
    refreshInFlight = true
    try {
        currentDate.set(new Date())
        const date = get(selectedDateStore)
        const yesterday = get(yesterdayDate)
        if (get(fallbackDateStore) && !get(errorStore)) {
            // Probe for recovery without replacing the displayed snapshot on another 404.
            const id = resultsRequestId
            try {
                const snapshot = await getResultsForDate(yesterday)
                if (id !== resultsRequestId) return
                fallbackDateStore.set('')
                selectedDateStore.set(yesterday)
                players.set(snapshot.players)
                games.set(snapshot.games)
                errorStore.set(null)
                refreshErrorStore.set(null)
            } catch {
                // The dated fallback notice stays visible until recovery.
            }
        } else if (followsYesterday && date !== yesterday) {
            await setDate(yesterday, { followYesterday: true })
        } else {
            await loadPlayersForDate(date, { background: true })
        }
    } finally {
        refreshInFlight = false
    }
}

/**
 * Reset the application to its default state
 * (yesterday's date, players view, calendar closed)
 */
export async function resetToDefault() {
    const yesterday = get(yesterdayDate)
    // Reset view and calendar
    selectedViewStore.set('players')
    showCalendarView.set(false)

    return await setDate(yesterday, { followYesterday: true })
}
