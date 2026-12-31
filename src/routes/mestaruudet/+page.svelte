<script>
// @ts-nocheck

import { BadgeCheck } from 'lucide-svelte'
import { base } from '$app/paths'
import Card from '$lib/components/ui/Card.svelte'
import DataTable from '$lib/components/ui/DataTable.svelte'
import PageHeader from '$lib/components/ui/PageHeader.svelte'
import PageShell from '$lib/components/ui/PageShell.svelte'

/** @type {import('./$types').PageData} */
export let data

const { winners: _winners } = data
const winners = _winners
</script>

<svelte:head>
    <title>Suomalaiset NHL-mestarit - Stanley Cup voittajat</title>
    <meta
        name="description"
        content="Katso lista kaikista suomalaisista Stanley Cup -voittajista. Jari Kurri, Esa Tikkanen, Teemu Selänne ja muut suomalaiset NHL-mestarit."
    />
    <meta property="og:title" content="Suomalaiset NHL-mestarit - Stanley Cup voittajat" />
    <meta
        property="og:description"
        content="Katso lista kaikista suomalaisista Stanley Cup -voittajista. Jari Kurri, Esa Tikkanen, Teemu Selänne ja muut suomalaiset NHL-mestarit."
    />
    <meta property="og:url" content="https://suomalaisetnhlssa.fi/mestaruudet" />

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
                name: 'Mestaruudet',
                item: 'https://suomalaisetnhlssa.fi/mestaruudet',
            },
        ],
    })}</script>`}
</svelte:head>

<div class="public-view min-h-screen">
    <PageShell width="medium">
        <PageHeader
            backHref={base + '/'}
            backLabel="Takaisin etusivulle"
            title="Suomalaiset Stanley Cup -voittajat"
            subtitle={`Yhteensä ${winners.length} suomalaista pelaajaa on voittanut himoitun Stanley Cupin.`}
        />

        <Card padding="none" accent>
            <DataTable caption="Suomalaisten Stanley Cup -mestaruudet" class="championships">
                <thead>
                    <tr>
                        <th scope="col" class="text-left">Pelaaja</th>
                        <th scope="col">Mestaruudet</th>
                        <th scope="col" class="text-left">Vuodet ja joukkueet</th>
                    </tr>
                </thead>
                <tbody>
                    {#each winners as winner}
                        <tr>
                            <th scope="row" class="text-left">{winner.name}</th>
                            <td>
                                <div class="flex flex-col items-center">
                                    <span
                                        class="ui-stat-tile inline-flex h-8 w-8 items-center justify-center points-cell"
                                    >
                                        {winner.wins}
                                    </span>
                                    {#if winner.validation?.verified && winner.validation?.hasCup}
                                        <span
                                            class="text-xs text-green-800 mt-1 flex items-center gap-0.5"
                                            title="Vahvistettu paikallisesta datasta"
                                        >
                                            <BadgeCheck class="w-3 h-3" aria-hidden="true" />
                                            Vahvistettu
                                        </span>
                                    {/if}
                                </div>
                            </td>
                            <td class="text-left">
                                <ul class="space-y-1">
                                    {#each winner.years as win}
                                        <li class="flex items-center gap-2">
                                            <span class="font-mono font-medium text-slate-800"
                                                >{win.year}</span
                                            >
                                            <span class="text-slate-400">•</span>
                                            <span>{win.team}</span>
                                        </li>
                                    {/each}
                                </ul>
                            </td>
                        </tr>
                    {/each}
                </tbody>
            </DataTable>
        </Card>

        <div class="mt-8 text-center text-sm text-slate-500">
            <p>
                Lisäksi useita suomalaisia on voittanut Stanley Cupin valmennus- tai
                huoltotehtävissä.
            </p>
        </div>
    </PageShell>
</div>

<style>
</style>
