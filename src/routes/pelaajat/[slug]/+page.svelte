<script>
// @ts-nocheck

import { base } from '$app/paths'
import Card from '$lib/components/ui/Card.svelte'
import PageHeader from '$lib/components/ui/PageHeader.svelte'
import PageShell from '$lib/components/ui/PageShell.svelte'
import PlayerHeadshot from '$lib/components/ui/PlayerHeadshot.svelte'
import ViewMetadata from '$lib/components/ui/ViewMetadata.svelte'
import { calculateAge } from '$lib/utils/dateUtils.js'
import { correctFullName, nameToSlug } from '$lib/utils/finnishNameUtils.js'
import { fiAssists, fiGames, fiGoals, fiPoints } from '$lib/utils/finnishPlural.js'
import { jsonLdScript } from '$lib/utils/jsonLd.js'

/** @type {{ data: { player: any, sameTeamPlayers: any[], seasonId: string, slug: string, updatedAt: string | null } }} */
const { data } = $props()

const { player, sameTeamPlayers, seasonId, slug } = $derived(data)
const formattedSeason = $derived(`${seasonId.substring(0, 4)}-${seasonId.substring(6, 8)}`)

const playerName = $derived(
    player.skaterFullName || player.goalieFullName || player.name || 'Unknown Player'
)
const displayName = $derived(correctFullName(playerName))
const teamName = $derived(
    player.profileTeamAbbrev || player.currentTeam || player.teamAbbrevs || player.lastTeam || 'NHL'
)
const position = $derived(player.positionCode || player.position || 'N/A')
const isGoalie = $derived(position === 'G')
const hasSeasonStats = $derived(Boolean(player.hasSeasonStats ?? !player.isRosterProfile))
const profileGamesPlayed = $derived(player.gamesPlayed ?? player.careerGamesPlayed)

function getTeamFullName(abbrev) {
    const teamNames = {
        BOS: 'Boston Bruins',
        BUF: 'Buffalo Sabres',
        DET: 'Detroit Red Wings',
        FLA: 'Florida Panthers',
        MTL: 'Montreal Canadiens',
        OTT: 'Ottawa Senators',
        TBL: 'Tampa Bay Lightning',
        TOR: 'Toronto Maple Leafs',
        CAR: 'Carolina Hurricanes',
        CBJ: 'Columbus Blue Jackets',
        NJD: 'New Jersey Devils',
        NYI: 'New York Islanders',
        NYR: 'New York Rangers',
        PHI: 'Philadelphia Flyers',
        PIT: 'Pittsburgh Penguins',
        WSH: 'Washington Capitals',
        ARI: 'Arizona Coyotes',
        CHI: 'Chicago Blackhawks',
        COL: 'Colorado Avalanche',
        DAL: 'Dallas Stars',
        MIN: 'Minnesota Wild',
        NSH: 'Nashville Predators',
        STL: 'St. Louis Blues',
        WPG: 'Winnipeg Jets',
        ANA: 'Anaheim Ducks',
        CGY: 'Calgary Flames',
        EDM: 'Edmonton Oilers',
        LAK: 'Los Angeles Kings',
        SJS: 'San Jose Sharks',
        SEA: 'Seattle Kraken',
        UTA: 'Utah Hockey Club',
        VAN: 'Vancouver Canucks',
        VGK: 'Vegas Golden Knights',
    }
    return teamNames[abbrev] || abbrev
}

const teamFullName = $derived(getTeamFullName(teamName))
const pageTitle = $derived(
    hasSeasonStats
        ? `${displayName} - ${teamFullName} - Tilastot | Suomalaiset NHL:ssä`
        : `${displayName} - NHL-profiili | Suomalaiset NHL:ssä`
)
const ogTitle = $derived(
    hasSeasonStats
        ? `${displayName} - ${teamFullName} - NHL-tilastot`
        : `${displayName} - suomalainen NHL-pelaaja`
)
const playerDescription = $derived(
    hasSeasonStats
        ? `Katso pelaajan ${displayName} tilastot kaudella ${formattedSeason}. ${teamFullName}, ${position}, ${fiGames(player.gamesPlayed || 0)}, ${player.goals || 0}+${player.assists || 0}=${player.points || 0}.`
        : `Katso pelaajan ${displayName} NHL-profiili. Suomalainen ${position}, ${teamFullName}.`
)
const ogDescription = $derived(
    hasSeasonStats
        ? `${displayName} - ${teamFullName}: ${fiGames(player.gamesPlayed || 0)}, ${fiGoals(player.goals || 0)}, ${fiAssists(player.assists || 0)}, ${fiPoints(player.points || 0)} kaudella ${formattedSeason}.`
        : `${displayName} - suomalainen NHL-pelaaja. ${teamFullName}.`
)
const playerImage = $derived(
    player.headshot && /^https?:\/\//i.test(player.headshot)
        ? player.headshot
        : player.headshot
          ? `https://cms.nhk.bamgrid.com/images/${player.headshot}`
          : undefined
)

function getPlayerName(p) {
    return correctFullName(p.skaterFullName || p.goalieFullName)
}

function getPlayerSlug(p) {
    return p.profileSlug ?? nameToSlug(getPlayerName(p))
}
</script>

<svelte:head>
    <title>{pageTitle}</title>
    <meta name="description" content={playerDescription} />
    <meta property="og:title" content={ogTitle} />
    <meta property="og:description" content={ogDescription} />
    <meta property="og:url" content={`https://suomalaisetnhlssa.fi/pelaajat/${slug}`} />

    <!-- Person Schema for SEO -->
    {@html jsonLdScript({
        '@context': 'https://schema.org',
        '@type': 'Person',
        name: displayName,
        url: `https://suomalaisetnhlssa.fi/pelaajat/${slug}`,
        image: playerImage,
        jobTitle: `Professional Ice Hockey ${isGoalie ? 'Goaltender' : 'Player'}`,
        memberOf: {
            '@type': 'SportsTeam',
            name: teamFullName,
            sport: 'Ice Hockey',
        },
        affiliation: {
            '@type': 'SportsTeam',
            name: teamFullName,
            sport: 'Ice Hockey',
        },
        nationality: {
            '@type': 'Country',
            name: 'Finland',
        },
    })}

    <!-- Breadcrumb Schema -->
    {@html jsonLdScript({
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
            {
                '@type': 'ListItem',
                position: 3,
                name: displayName,
                item: `https://suomalaisetnhlssa.fi/pelaajat/${slug}`,
            },
        ],
    })}
</svelte:head>

<div class="public-view min-h-screen">
    <PageShell width="medium">
        <PageHeader
            backHref={base + '/pelaajat'}
            backLabel="Takaisin pelaajiin"
            title={displayName}
            subtitle={hasSeasonStats
                ? `Kauden ${formattedSeason} pelaajaprofiili`
                : 'NHL-pelaajaprofiili'}
        />

        <!-- Player Header -->
        <div class="mb-6 sm:mb-8">
            <Card padding="none" accent>
                <div class="profile-head">
                    <div
                        class="flex flex-col sm:flex-row items-center gap-4 sm:gap-6 text-center sm:text-left"
                    >
                        <div
                            class="ui-stat-tile w-24 h-24 sm:w-32 sm:h-32 flex items-center justify-center overflow-hidden"
                        >
                            <PlayerHeadshot
                                playerId={player.playerId}
                                explicitUrl={player.headshot}
                                teamAbbrev={teamName}
                                {seasonId}
                                alt={`${displayName} - ${teamFullName}`}
                                imageClass="w-full h-full object-cover"
                                fallbackClass="w-full h-full flex items-center justify-center text-4xl font-bold text-slate-900"
                                initials={displayName
                                    .split(' ')
                                    .map((n) => n[0])
                                    .join('')}
                                loading="eager"
                            />
                        </div>
                        <div class="min-w-0">
                            <p class="mb-2 text-xl font-bold sm:text-2xl">{teamFullName}</p>
                            <div
                                class="flex flex-wrap items-center justify-center sm:justify-start gap-x-3 gap-y-1 text-sm sm:text-base text-slate-500"
                            >
                                <span>{position}</span>
                                <span>•</span>
                                <span
                                    >#{player.jerseyNumber ||
                                        player.sweaterNumber ||
                                        player.playerId}</span
                                >
                                {#if player.birthDate || player.age}
                                    <span>•</span>
                                    <span
                                        >{player.birthDate
                                            ? calculateAge(player.birthDate)
                                            : player.age}v</span
                                    >
                                {/if}
                            </div>
                            {#if player.latestMove}
                                <div
                                    class="mt-3 inline-flex max-w-full border border-slate-200 px-3 py-1 text-[0.65rem] sm:text-xs uppercase tracking-[0.12em] sm:tracking-[0.18em] text-slate-500"
                                >
                                    Siirtyi: {player.latestMove.oldTeam} → {player.latestMove
                                        .newTeam}
                                </div>
                            {/if}
                        </div>
                    </div>
                </div>

                <!-- Stats Grid -->
                <div class="stats-panel">
                    <h2 class="section-title">
                        {hasSeasonStats ? `Kauden ${formattedSeason} tilastot` : 'NHL-profiili'}
                    </h2>
                    {#if hasSeasonStats}
                        <div class="profile-stats">
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {player.gamesPlayed}
                                </div>
                                <div class="view-description">Ottelut</div>
                            </div>
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {player.goals}
                                </div>
                                <div class="view-description">Maalit</div>
                            </div>
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {player.assists}
                                </div>
                                <div class="view-description">Syötöt</div>
                            </div>
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {player.points}
                                </div>
                                <div class="view-description">Pisteet</div>
                            </div>
                        </div>
                    {:else}
                        <div class="profile-stats">
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {profileGamesPlayed ?? '-'}
                                </div>
                                <div class="view-description">NHL-ottelut</div>
                            </div>
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {teamName}
                                </div>
                                <div class="view-description">Joukkue</div>
                            </div>
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {position}
                                </div>
                                <div class="view-description">Pelipaikka</div>
                            </div>
                            <div class="ui-stat-tile">
                                <div class="text-base sm:text-xl font-bold text-slate-900">
                                    {player.birthplace || 'Suomi'}
                                </div>
                                <div class="view-description">Syntymäpaikka</div>
                            </div>
                        </div>
                    {/if}

                    {#if hasSeasonStats && !isGoalie}
                        <div class="profile-stats profile-stats--secondary">
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {player.plusMinus > 0 ? '+' : ''}{player.plusMinus}
                                </div>
                                <div class="view-description">+/−</div>
                            </div>
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {player.penaltyMinutes || 0}
                                </div>
                                <div class="view-description">Jäähymin</div>
                            </div>
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {player.pointsPerGame?.toFixed(2) || '0.00'}
                                </div>
                                <div class="view-description">Pisteka.</div>
                            </div>
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {player.shootingPct
                                        ? (player.shootingPct * 100).toFixed(1) + '%'
                                        : '-'}
                                </div>
                                <div class="view-description">Laukais-%</div>
                            </div>
                        </div>
                    {:else if hasSeasonStats}
                        <div class="profile-stats profile-stats--secondary">
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {player.saves || 0}
                                </div>
                                <div class="view-description">Torjunnat</div>
                            </div>
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {player.goalsAgainst || 0}
                                </div>
                                <div class="view-description">Päästetyt</div>
                            </div>
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {player.savePercentage
                                        ? (player.savePercentage * 100).toFixed(2) + '%'
                                        : '-'}
                                </div>
                                <div class="view-description">Torjunta-%</div>
                            </div>
                            <div class="ui-stat-tile">
                                <div class="stat-value">
                                    {player.gamesStarted || 0}
                                </div>
                                <div class="view-description">Aloitukset</div>
                            </div>
                        </div>
                    {/if}
                </div>
            </Card>
        </div>

        <!-- Same Team Players (Internal Linking) -->
        {#if sameTeamPlayers.length > 0}
            <Card>
                <h2 class="section-title">Samassa joukkueessa pelaavat</h2>
                <p class="text-sm sm:text-base text-gray-600 mb-4 sm:mb-6">
                    Muut suomalaispelaajat joukkueessa {teamFullName}:
                </p>
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {#each sameTeamPlayers as teammate}
                        <a
                            href={`${base}/pelaajat/${getPlayerSlug(teammate)}`}
                            class="ui-surface ui-surface--interactive flex items-center gap-3 sm:gap-4 p-3 sm:p-4 group"
                        >
                            <div
                                class="ui-stat-tile w-12 h-12 sm:w-14 sm:h-14 flex-shrink-0 overflow-hidden"
                            >
                                <PlayerHeadshot
                                    playerId={teammate.playerId}
                                    teamAbbrev={teammate.teamAbbrevs}
                                    {seasonId}
                                    alt={`${getPlayerName(teammate)} - ${teamFullName}`}
                                    imageClass="w-full h-full object-cover"
                                    fallbackClass="w-full h-full flex items-center justify-center text-sm font-bold text-gray-600"
                                    initials={getPlayerName(teammate)
                                        .split(' ')
                                        .map((n) => n[0])
                                        .join('')}
                                    loading="lazy"
                                />
                            </div>
                            <div>
                                <h3
                                    class="font-bold text-gray-900 group-hover:text-slate-700 transition-colors"
                                >
                                    {getPlayerName(teammate)}
                                </h3>
                                <div class="text-sm text-gray-500">
                                    {fiPoints(teammate.points)} • {teammate.positionCode}
                                </div>
                            </div>
                        </a>
                    {/each}
                </div>
            </Card>
        {/if}

        <!-- Updated timestamp -->
        {#if data.updatedAt}
            <ViewMetadata class="mt-8">
                Päivitetty: {new Date(data.updatedAt).toLocaleString('fi-FI')}
            </ViewMetadata>
        {/if}
    </PageShell>
</div>

<style>
.stats-panel,
.profile-head {
    padding: var(--card-padding-y) var(--card-padding-x);
}
.profile-head {
    background: var(--color-table-head);
    border-bottom: var(--card-border);
}
.section-title {
    margin-bottom: var(--space-4);
}
.profile-stats {
    display: grid;
    grid-template-columns: repeat(4, minmax(0, 1fr));
    gap: var(--space-4);
}
.profile-stats--secondary {
    margin-top: var(--space-4);
}
.profile-stats .ui-stat-tile {
    text-align: center;
    overflow-wrap: anywhere;
    padding: var(--space-3);
    color: var(--color-ink);
}
.stat-value {
    font-size: clamp(1.5rem, 3vw, 1.875rem);
    font-weight: 700;
    line-height: 1.25;
    font-variant-numeric: tabular-nums;
}
.profile-stats--secondary .stat-value {
    font-size: clamp(1.25rem, 2vw, 1.5rem);
}
@media (max-width: 767px) {
    .profile-stats {
        grid-template-columns: repeat(2, minmax(0, 1fr));
        gap: var(--space-3);
    }
    .profile-stats--secondary {
        margin-top: var(--space-3);
    }
}
</style>
