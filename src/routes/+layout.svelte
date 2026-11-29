<script>
// @ts-nocheck
import '../app.css'
import { onMount } from 'svelte'
import { base } from '$app/paths'
import { page } from '$app/stores'
import ErrorBoundary from '$lib/components/ui/ErrorBoundary.svelte'
import SiteNotices from '$lib/components/ui/SiteNotices.svelte'
import VerticalAd from '$lib/components/ui/VerticalAd.svelte'
import VerticalAdLeft from '$lib/components/ui/VerticalAdLeft.svelte'
import siteNotices from '$lib/config/site-notices.json'
import { initializeGameData } from '$lib/stores/gameData.js'

const { children } = $props()
let previewNotices = $state(false)

// Own the app-wide data lifecycle: start on mount, stop on dispose.
onMount(() => {
    previewNotices = ['localhost', '127.0.0.1', '[::1]'].includes(window.location.hostname)
    return initializeGameData()
})

const _siteUrl = 'https://suomalaisetnhlssa.fi'
const _siteName = 'Suomalaiset NHL:ssä'
const _socialImage = `${_siteUrl}/og-image.png`
const _defaultDescription =
    'Miten suomalaisilla kulkee NHL:ssä? Tutki päivän ottelut, pisteet ja onnistumiset.'
const _canonicalUrl = $derived(
    `${_siteUrl}${$page.url.pathname === '/' ? '/' : $page.url.pathname.replace(/\/$/, '')}`
)
const _isDesignSystemExempt = $derived($page.route.id === '/ads')
</script>

<svelte:head>
    <meta
        name="keywords"
        content="suomi nhl, nhl suomi, suomalaiset nhl-pelaajat, NHL, suomalaiset pelaajat, jääkiekko, pisteet, maalit, syötöt, Leijonat, suomalaisten nhl"
    />
    <meta name="language" content="fi" />

    <!-- Open Graph -->
    <meta property="og:site_name" content={_siteName} />
    <meta property="og:locale" content="fi_FI" />
    <meta property="og:type" content="website" />
    <meta property="og:image" content={_socialImage} />
    <meta property="og:image:width" content="1200" />
    <meta property="og:image:height" content="630" />
    <meta
        property="og:image:alt"
        content="Suomalaiset NHL:ssä - Suomalaisten NHL-pelaajien tilastot"
    />

    <!-- Twitter Card -->
    <meta name="twitter:card" content="summary_large_image" />
    <meta name="twitter:title" content={_siteName} />
    <meta name="twitter:description" content={_defaultDescription} />
    <meta name="twitter:image" content={_socialImage} />
    <meta
        name="twitter:image:alt"
        content="Suomalaiset NHL:ssä - Suomalaisten NHL-pelaajien tilastot"
    />

    <!-- Canonical URL -->
    <link rel="canonical" href={_canonicalUrl} />

    <!-- Hreflang for international Finnish speakers (dynamic per page) -->
    <link rel="alternate" hreflang="fi" href={_canonicalUrl} />
    <link rel="alternate" hreflang="x-default" href={_canonicalUrl} />

    <link rel="icon" type="image/svg+xml" href={base + '/logo.svg?v=2'} sizes="any" />

    <!-- Note: Google Fonts loaded in app.html with async pattern -->

    <!-- JSON-LD Structured Data -->
    {@html `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: _siteName,
        url: _siteUrl,
        description: _defaultDescription,
        inLanguage: 'fi',
    })}</script>`}

    <!-- Sports Organization Schema -->
    {@html `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'SportsOrganization',
        name: 'Suomalaiset NHL-pelaajat',
        description:
            'Suomi NHL-pelaajien tilastot ja seuranta. Seuraa suomalaisten jääkiekkoilijoiden otteluita, pisteitä ja maaleja NHL-liigassa.',
        url: _siteUrl,
        sport: 'Ice hockey',
        category: 'Professional NHL players from Finland',
    })}</script>`}

    <!-- Breadcrumb Schema -->
    {@html `<script type="application/ld+json">${JSON.stringify({
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
            {
                '@type': 'ListItem',
                position: 1,
                name: 'Etusivu',
                item: _siteUrl + '/',
            },
        ],
    })}</script>`}
</svelte:head>

<div
    class="app-shell min-h-screen flex flex-col relative"
    class:design-system-exempt={_isDesignSystemExempt}
    class:app-shell--site-notices={!_isDesignSystemExempt}
    style="color-scheme: light;"
>
    <!-- Vertical Ad Sidebars -->
    <VerticalAd />
    <VerticalAdLeft />

    <!-- <Header /> -->
    <main class="flex-1 w-full relative z-10">
        <ErrorBoundary>
            {@render children()}
        </ErrorBoundary>
    </main>
    {#if !_isDesignSystemExempt}
        <SiteNotices notices={siteNotices} preview={previewNotices} />
    {/if}
    <!-- <Footer /> -->
</div>

<style>
.app-shell--site-notices {
    --site-notices-button-size: 2.75rem;
    --site-notices-bottom: max(var(--space-4), env(safe-area-inset-bottom));
    --site-notices-clearance: calc(
        var(--site-notices-bottom) + var(--site-notices-button-size) + var(--space-2)
    );
    padding-bottom: var(--site-notices-clearance);
}
</style>
