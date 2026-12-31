<script>
// @ts-nocheck

import { fade } from 'svelte/transition'
import { base } from '$app/paths'
import Card from '$lib/components/ui/Card.svelte'
import DataTable from '$lib/components/ui/DataTable.svelte'
import Notice from '$lib/components/ui/Notice.svelte'
import PageHeader from '$lib/components/ui/PageHeader.svelte'
import PageShell from '$lib/components/ui/PageShell.svelte'
import TeamLogo from '$lib/components/ui/TeamLogo.svelte'
import ViewMetadata from '$lib/components/ui/ViewMetadata.svelte'
import ViewState from '$lib/components/ui/ViewState.svelte'

/** @type {import('./$types').PageData} */
export let data

const { players: _players, error: _error, seasonId } = data

const players = _players
const error = _error

// Helper to format season display (e.g. 2025-2026 -> 2025-26)
const formattedSeason = `${seasonId.substring(0, 4)}-${seasonId.substring(6, 8)}`
</script>

<svelte:head>
    <title>Suomalaisten pistepörssi {formattedSeason} - Tilastot per kausi - NHL</title>
    <meta
        name="description"
        content="Kaikki suomalaiset NHL-pelaajat ja tilastot per kausi. Katso kuka johtaa suomalaisten pistepörssiä kaudella {formattedSeason}."
    />
    <meta
        property="og:title"
        content="Suomalaisten pistepörssi {formattedSeason} - Tilastot per kausi - NHL"
    />
    <meta
        property="og:description"
        content="Kaikki suomalaiset NHL-pelaajat ja tilastot per kausi. Katso kuka johtaa suomalaisten pistepörssiä kaudella {formattedSeason}."
    />
    <meta property="og:url" content="https://suomalaisetnhlssa.fi/pisteporssi" />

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
                name: 'Pistepörssi',
                item: 'https://suomalaisetnhlssa.fi/pisteporssi',
            },
        ],
    })}</script>`}
</svelte:head>

<div class="public-view min-h-screen">
    <PageShell width="wide">
        <PageHeader
            backHref={base + '/'}
            backLabel="Takaisin etusivulle"
            title="Suomalaisten pistepörssi"
            subtitle={`NHL-kauden ${formattedSeason} tehokkaimmat suomalaispelaajat`}
        />

        {#if error}
            <Notice variant="error">{error}</Notice>
        {:else if players.length === 0}
            <ViewState message="Ei tilastoja saatavilla tälle kaudelle vielä." />
        {:else}
            <!-- Leaderboard Table -->
            <div in:fade={{ duration: 300 }}>
                <Card padding="none" accent>
                    <DataTable
                        caption={`Suomalaisten pistepörssi ${formattedSeason}`}
                        class="leaderboard-table"
                        scrollClass="leaderboard-scroll-area"
                    >
                        <thead>
                            <tr>
                                <th scope="col">#</th>
                                <th scope="col" class="text-left">Pelaaja</th>
                                <th scope="col" class="team">Joukkue</th>
                                <th scope="col" class="points-cell" title="Pisteet">P</th>
                                <th scope="col" title="Ottelut">O</th>
                                <th scope="col" title="Maalit">M</th>
                                <th scope="col" title="Syötöt">S</th>

                                <th scope="col" title="Plus/miinus">+/−</th>
                                <th scope="col" title="Rangaistusminuutit">Jäähymin</th>
                                <th scope="col" title="Keskimääräinen peliaika">Peliaika/O</th>
                            </tr>
                        </thead>
                        <tbody>
                            {#each players as player, index}
                                <tr>
                                    <td><span class="rank">{index + 1}</span></td>
                                    <th scope="row" class="text-left">
                                        {player.skaterFullName}
                                        <span class="player-meta"
                                            >{player.teamAbbrevs} · {player.positionCode}</span
                                        >
                                    </th>
                                    <td class="team"
                                        ><TeamLogo team={player.teamAbbrevs} size="32" /></td
                                    >
                                    <td class="points-cell">{player.points}</td>
                                    <td>{player.gamesPlayed}</td>
                                    <td>{player.goals}</td>
                                    <td>{player.assists}</td>

                                    <td>{player.plusMinus > 0 ? '+' : ''}{player.plusMinus}</td>
                                    <td>{player.penaltyMinutes}</td>
                                    <td
                                        >{Math.floor(player.timeOnIcePerGame / 60)}:{Math.floor(
                                            player.timeOnIcePerGame % 60
                                        )
                                            .toString()
                                            .padStart(2, '0')}</td
                                    >
                                </tr>
                            {/each}
                        </tbody>
                    </DataTable>
                </Card>
            </div>

            {#if data.updatedAt}
                <ViewMetadata class="mt-8">
                    <p class="mt-2 text-xs">
                        Päivitetty: {new Date(data.updatedAt).toLocaleString('fi-FI')}
                    </p>
                </ViewMetadata>
            {/if}
        {/if}
    </PageShell>
</div>

<style>
.rank {
    display: inline-grid;
    place-items: center;
    width: 1.65rem;
    height: 1.65rem;
    border-radius: var(--card-radius-sm);
    font-size: 0.8125rem;
    font-weight: 700;
    color: var(--color-muted);
}
tr:nth-child(1) .rank {
    color: #755100;
    background: #fff0bd;
}
tr:nth-child(2) .rank {
    color: #35435b;
    background: #dfe8f3;
}
tr:nth-child(3) .rank {
    color: #813e15;
    background: #fbe2cd;
}
tbody th {
    font-size: 0.9375rem;
}
.player-meta {
    display: none;
    color: var(--color-muted);
    font-size: 0.75rem;
    font-weight: 500;
}
td.points-cell {
    font-size: 1rem;
}
@media (max-width: 767px) {
    .team {
        display: none;
    }
    .player-meta {
        display: block;
    }
    .text-left {
        position: sticky;
        left: 0;
        white-space: normal;
        min-width: 8rem;
        max-width: 9rem;
        background: var(--color-table-head);
        box-shadow: 1px 0 var(--color-panel-border);
    }
    tbody .text-left {
        background: var(--color-panel);
    }
    :global(.leaderboard-table) :is(td, th) {
        padding-inline: var(--space-2);
    }
    tbody th {
        font-size: 0.875rem;
    }
}
</style>
