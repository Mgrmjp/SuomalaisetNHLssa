<script>
// @ts-nocheck

import { onMount } from 'svelte'
import Button from '$lib/components/ui/Button.svelte'
import ErrorBoundary from '$lib/components/ui/ErrorBoundary.svelte'
import TeamLogo from '$lib/components/ui/TeamLogo.svelte'
import ViewState from '$lib/components/ui/ViewState.svelte'
import { fetchLocalJSON } from '$lib/utils/apiHelpers.js'
import { correctFullName } from '$lib/utils/finnishNameUtils.js'
import { normalizeRosterData } from '$lib/utils/rosterNormalization.js'
import teamMapping from '$lib/utils/teamMapping.js'

// State
let _activeCount = $state(0)
let _teamsMap = $state(new Map())
let _inactivePlayers = $state([])
let _loading = $state(true)
let _error = $state(null)

// Load and process Finnish players data
async function loadFinnishRoster() {
    _loading = true
    _error = null

    try {
        // Load from the cache JSON file directly
        const rawData = await fetchLocalJSON('/data/players/finnish-roster.json')

        if (!rawData) {
            throw new Error('Failed to load Finnish players data')
        }

        // Normalize both cache formats (object keyed by ID, legacy array) and
        // apply Finnish display-name correction for this component.
        const playerList = normalizeRosterData(rawData).map((player) => ({
            ...player,
            name: correctFullName(player.name),
        }))

        // Group active players by team and move UNKNOWN/non-active into inactive list
        const teams = new Map()
        const inactive = []

        for (const player of playerList) {
            const teamAbbr = player.team_abbrev || player.team || 'UNKNOWN'
            const isInactive = !player.is_active || teamAbbr === 'UNKNOWN'

            if (isInactive) {
                inactive.push({ ...player, team_abbrev: teamAbbr })
                continue
            }

            if (!teams.has(teamAbbr)) {
                teams.set(teamAbbr, [])
            }
            teams.get(teamAbbr).push(player)
        }

        // Sort teams alphabetically by full name
        const sortedTeams = new Map(
            [...teams.entries()].sort((a, b) => {
                const aName = teamMapping[a[0]] || a[0]
                const bName = teamMapping[b[0]] || b[0]
                return aName.localeCompare(bName)
            })
        )

        _teamsMap = sortedTeams

        _inactivePlayers = inactive.sort((a, b) => (b.games_played ?? 0) - (a.games_played ?? 0))
        _activeCount = playerList.length - inactive.length
    } catch (err) {
        console.error('Error loading Finnish roster:', err)
        _error = 'Pelaajaluettelon lataaminen epäonnistui'
    } finally {
        _loading = false
    }
}

onMount(() => {
    loadFinnishRoster()
})

// Get sorted players for a team (by position: C, LW, RW, D, G)
function _sortPlayersByPosition(teamPlayers) {
    const positionOrder = { C: 1, LW: 2, RW: 3, D: 4, G: 5 }
    return [...teamPlayers].sort((a, b) => {
        const aPos = (a.position || 'Z').toUpperCase()
        const bPos = (b.position || 'Z').toUpperCase()
        const aOrder = positionOrder[aPos] ?? 99
        const bOrder = positionOrder[bPos] ?? 99
        if (aOrder !== bOrder) return aOrder - bOrder
        return (a.name || '').localeCompare(b.name || '')
    })
}

// Get position display name
function _getPositionName(pos) {
    const positionNames = {
        C: 'Keskushyökkääjä',
        LW: 'Vasen laitahyökkääjä',
        RW: 'Oikea laitahyökkääjä',
        D: 'Puolustaja',
        G: 'Maalivahti',
    }
    return positionNames[pos?.toUpperCase()] || pos || ''
}

// Format birth date for display
function _formatBirthDate(dateStr) {
    if (!dateStr) return null
    const date = new Date(dateStr)
    return `${date.getDate()}.${date.getMonth() + 1}.${date.getFullYear()}`
}
</script>

<div class="finnish-roster">
    {#if _loading}
        <ViewState busy message="Ladataan suomalaisten NHL-pelaajien luetteloa…" />
    {:else if _error}
        <ErrorBoundary>
            <ViewState title="Pelaajaluetteloa ei ole saatavilla" message={_error}>
                {#snippet actions()}
                    <Button variant="primary" onclick={loadFinnishRoster}>Yritä uudelleen</Button>
                {/snippet}
            </ViewState>
        </ErrorBoundary>
    {:else}
        <div class="roster-header">
            <h2 class="section-title">Aktiiviset pelaajat</h2>
            <p class="view-description">
                {_teamsMap.size} joukkuetta · {_activeCount} aktiivista suomalaispelaajaa
            </p>
        </div>

        <div class="teams-grid">
            {#each Array.from(_teamsMap.entries()) as [teamAbbr, teamPlayers]}
                {@const teamName = teamMapping[teamAbbr] || teamAbbr}
                {@const sortedPlayers = _sortPlayersByPosition(teamPlayers)}
                <div class="team-card ui-surface">
                    <!-- Team Header -->
                    <div class="team-header">
                        <div class="team-badge">
                            <TeamLogo team={teamAbbr} size="40" />
                        </div>
                        <div class="team-info">
                            <h3 class="team-name">{teamName}</h3>
                            <p class="player-count">
                                {teamPlayers.length} pelaaj{teamPlayers.length === 1 ? 'a' : 'aa'}
                            </p>
                        </div>
                    </div>

                    <!-- Players List -->
                    <div class="players-list">
                        {#each sortedPlayers as player}
                            <div class="player-row">
                                <span class="player-number">{player.jersey_number ?? '-'}</span>
                                <span class="player-name">{player.name}</span>
                                <span class="player-position">{player.position || '-'}</span>
                                <span class="player-birthdate">
                                    {#if player.birth_date}
                                        {_formatBirthDate(player.birth_date)}
                                    {:else}
                                        -
                                    {/if}
                                </span>
                            </div>
                        {/each}
                    </div>
                </div>
            {/each}
        </div>

        {#if _inactivePlayers.length > 0}
            <div class="inactive-section">
                <h2 class="section-title">Muut ja entiset NHL-pelaajat</h2>
                <p class="view-description">Pelatut NHL-ottelut ja viimeisin NHL-joukkue</p>
                <div class="inactive-list ui-surface">
                    {#each _inactivePlayers as player}
                        <div class="player-row inactive">
                            <span class="player-number">{player.jersey_number ?? '-'}</span>
                            <div>
                                <span class="player-name">{player.name}</span>
                                <span class="player-team"
                                    >{player.position || '–'} · {player.lastTeam &&
                                    player.lastTeam !== 'UNKNOWN'
                                        ? teamMapping[player.lastTeam] || player.lastTeam
                                        : 'Ei NHL:ssa'}</span
                                >
                            </div>
                            <span class="player-gp">{player.games_played ?? '–'} GP</span>
                        </div>
                    {/each}
                </div>
            </div>
        {/if}
    {/if}
</div>

<style>
.roster-header,
.inactive-section .view-description {
    margin-bottom: var(--space-4);
}
.teams-grid,
.inactive-list {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 20rem), 1fr));
}
.teams-grid {
    gap: var(--space-4);
    align-items: start;
}
.team-header {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    padding: var(--space-4);
    background: var(--color-table-head);
    border-bottom: var(--card-border);
}
.team-info {
    min-width: 0;
}
.team-name,
.player-count {
    margin: 0;
}
.team-name {
    font-size: 1.0625rem;
    line-height: 1.3;
    font-weight: 700;
    color: var(--color-ink);
}
.player-count {
    font-size: 0.875rem;
    color: var(--color-muted);
}
.player-row {
    display: grid;
    grid-template-columns: 2rem minmax(0, 1fr) 1.5rem auto;
    gap: var(--space-2);
    padding: var(--space-3);
    align-items: center;
    font-size: 0.875rem;
    color: var(--color-ink);
    font-variant-numeric: tabular-nums;
}
.players-list .player-row + .player-row {
    border-top: var(--card-border);
}
.player-row:hover {
    background: var(--color-table-hover);
}
.player-number,
.player-position {
    text-align: center;
    font-weight: 600;
}
.player-number {
    color: var(--accent);
}
.player-name {
    font-weight: 600;
    overflow-wrap: anywhere;
}
.player-team,
.player-gp,
.player-position,
.player-birthdate {
    display: block;
    color: var(--color-muted);
    font-size: 0.75rem;
}
.player-team {
    overflow-wrap: anywhere;
}
.player-birthdate,
.player-gp {
    text-align: right;
    white-space: nowrap;
}
.inactive-section {
    margin-top: var(--space-7);
}
.inactive-list {
    gap: 1px;
    background: var(--color-panel-border);
}
.player-row.inactive {
    grid-template-columns: 2rem minmax(0, 1fr) auto;
    box-shadow: 0 0 0 1px var(--color-panel-border);
}
</style>
