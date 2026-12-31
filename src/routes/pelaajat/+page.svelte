<script>
// @ts-nocheck

import { base } from '$app/paths'
import Notice from '$lib/components/ui/Notice.svelte'
import PageHeader from '$lib/components/ui/PageHeader.svelte'
import PageShell from '$lib/components/ui/PageShell.svelte'
import TeamLogo from '$lib/components/ui/TeamLogo.svelte'
import ViewMetadata from '$lib/components/ui/ViewMetadata.svelte'
import ViewState from '$lib/components/ui/ViewState.svelte'
import { calculateAge } from '$lib/utils/dateUtils.js'
import { correctFullName, nameToSlug } from '$lib/utils/finnishNameUtils.js'
import { fiGames } from '$lib/utils/finnishPlural.js'

/** @type {{ data: { skaters: any[], goalies: any[], seasonId: string, error: string | null, updatedAt: string | null } }} */
const { data } = $props()

const { skaters, goalies, seasonId, error: _error } = $derived(data)
const _formattedSeason = $derived(`${seasonId.substring(0, 4)}-${seasonId.substring(6, 8)}`)

let searchTerm = $state('')

const allPlayers = $derived(
    [...skaters, ...goalies].sort((a, b) => {
        const nameA = a.skaterFullName || a.goalieFullName
        const nameB = b.skaterFullName || b.goalieFullName
        return nameA.localeCompare(nameB)
    })
)

const filteredPlayers = $derived(
    allPlayers.filter((player) => {
        const name = correctFullName(player.skaterFullName || player.goalieFullName)
        const team = player.teamAbbrevs
        const search = searchTerm.toLowerCase()
        return name.toLowerCase().includes(search) || team.toLowerCase().includes(search)
    })
)

function getPlayerName(player) {
    return correctFullName(player.skaterFullName || player.goalieFullName)
}

function getPlayerSlug(player) {
    return player.profileSlug ?? nameToSlug(getPlayerName(player))
}
</script>

<svelte:head>
    <title>Kaikki suomalaiset NHL-pelaajat {_formattedSeason} - Lista ja tilastot</title>
    <meta
        name="description"
        content="Katso lista kaikista suomalaisista NHL-pelaajista kaudella {_formattedSeason}. Mukana kaikki kenttäpelaajat ja maalivahdit joukkueineen."
    />
    <meta property="og:title" content="Kaikki suomalaiset NHL-pelaajat {_formattedSeason}" />
    <meta
        property="og:description"
        content="Katso lista kaikista suomalaisista NHL-pelaajista kaudella {_formattedSeason}. Mukana kaikki kenttäpelaajat ja maalivahdit joukkueineen."
    />
    <meta property="og:url" content="https://suomalaisetnhlssa.fi/pelaajat" />

    <!-- Breadcrumb Schema -->
    {@html `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            {
                '@type': 'ListItem',
                position: 1,
                name: 'Etusivu',
                item: 'https://suomalaisetnhlssa.fi/',
            },
            {
                '@type': 'ListItem',
                position: 2,
                name: 'Pelaajat',
                item: 'https://suomalaisetnhlssa.fi/pelaajat',
            },
        ],
    })}</script>`}

    <!-- CollectionPage Schema for players list -->
    {@html `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'CollectionPage',
        name: `Suomalaiset NHL-pelaajat ${_formattedSeason}`,
        description: `Kaikki suomalaiset NHL-pelaajat kaudella ${_formattedSeason}`,
        url: 'https://suomalaisetnhlssa.fi/pelaajat',
        numberOfItems: filteredPlayers.length,
        inLanguage: 'fi',
    })}</script>`}
</svelte:head>

<div class="public-view min-h-screen">
    <PageShell width="wide">
        <PageHeader
            backHref={base + '/'}
            backLabel="Takaisin etusivulle"
            title="Kaikki suomalaiset NHL-pelaajat"
            subtitle={`Kausi ${_formattedSeason}`}
        >
            <!-- Search -->
            <div class="max-w-md">
                <label class="sr-only" for="player-search">Hae pelaajaa tai joukkuetta</label>
                <input
                    id="player-search"
                    type="text"
                    bind:value={searchTerm}
                    placeholder="Hae pelaajaa tai joukkuetta..."
                    class="ui-control w-full"
                />
            </div>
        </PageHeader>

        {#if _error}
            <Notice variant="error">{_error}</Notice>
        {:else if filteredPlayers.length === 0}
            <ViewState
                title="Pelaajia ei löytynyt"
                message="Kokeile toista pelaajan tai joukkueen nimeä."
            />
        {:else}
            <div class="directory-grid">
                {#each filteredPlayers as player}
                    <a
                        href={`${base}/pelaajat/${getPlayerSlug(player)}`}
                        class="player-directory-card ui-surface ui-surface--interactive"
                    >
                        <div class="team-badge">
                            <TeamLogo team={player.teamAbbrevs} size="40" />
                        </div>
                        <div>
                            <h2>{getPlayerName(player)}</h2>
                            <div class="view-description">
                                {player.teamAbbrevs} • {player.positionCode}
                                {#if player.birthDate || player.age}
                                    • {player.birthDate
                                        ? calculateAge(player.birthDate)
                                        : player.age}v
                                {/if}
                            </div>
                            <div class="view-description">
                                {fiGames(player.gamesPlayed)}
                            </div>
                        </div>
                    </a>
                {/each}
            </div>

            <ViewMetadata class="mt-8">
                {#if data.updatedAt}Päivitetty: {new Date(data.updatedAt).toLocaleString('fi-FI')}
                    <br />{/if}
                Yhteensä {filteredPlayers.length} pelaajaa
            </ViewMetadata>
        {/if}
    </PageShell>
</div>

<style>
.directory-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(min(100%, 17rem), 1fr));
    gap: var(--space-4);
}
.player-directory-card {
    display: flex;
    align-items: center;
    gap: var(--space-4);
    padding: var(--card-padding-y) var(--card-padding-x);
    color: var(--color-ink);
    text-decoration: none;
    overflow-wrap: anywhere;
}
h2 {
    font-size: 1.0625rem;
    font-weight: 700;
    line-height: 1.3;
    margin: 0;
}
.player-directory-card:hover h2 {
    text-decoration: underline;
    color: var(--accent);
}
input.ui-control {
    cursor: text;
    font-weight: 500;
    min-height: 2.75rem;
    font-size: 1rem;
}
input::placeholder {
    color: var(--color-muted);
}
</style>
