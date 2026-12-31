<script>
// @ts-nocheck
import { base } from '$app/paths'
import StandingsView from '$lib/components/standings/StandingsView.svelte'
import PageHeader from '$lib/components/ui/PageHeader.svelte'
import PageShell from '$lib/components/ui/PageShell.svelte'
</script>

<svelte:head>
    <title>NHL-sarjataulukko - Suomalaiset NHL:ssä</title>
    <meta
        name="description"
        content="NHL sarjataulukko. Seuraa suomalaisten pelaajien joukkueiden sijoituksia."
    />
    <meta property="og:title" content="NHL-sarjataulukko - Suomalaiset NHL:ssä" />
    <meta
        property="og:description"
        content="NHL sarjataulukko. Seuraa suomalaisten pelaajien joukkueiden sijoituksia."
    />
    <meta property="og:url" content="https://suomalaisetnhlssa.fi/sarjataulukko" />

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
                name: 'Sarjataulukko',
                item: 'https://suomalaisetnhlssa.fi/sarjataulukko',
            },
        ],
    })}</script>`}
</svelte:head>

<div class="public-view min-h-screen">
    <PageShell width="wide">
        <PageHeader
            backHref={base + '/'}
            backLabel="Takaisin etusivulle"
            title="NHL-sarjataulukko"
            subtitle="Konferenssit ja divisioonat"
        />

        <section class="standings-content" aria-label="NHL-sarjataulukot">
            <StandingsView />
        </section>
    </PageShell>
</div>

<style>
.standings-content {
    min-width: 0;
}
</style>
