<script>
import { ChevronLeft } from 'lucide-svelte'
import { base } from '$app/paths'

const {
    title,
    subtitle = '',
    size = 'standard',
    align = 'left',
    showLogo = true,
    backHref = '',
    backLabel = 'Takaisin',
    children,
} = $props()
</script>

<header class="page-header" class:page-header--left={align === 'left'} data-size={size}>
    {#if backHref}
        <a class="page-header__back" href={backHref}>
            <ChevronLeft aria-hidden="true" size={16} strokeWidth={2} />
            <span>{backLabel}</span>
        </a>
    {/if}
    <div class="page-header__title">
        {#if showLogo}
            <a href={base + '/'} class="page-header__logo-link" aria-label="Palaa etusivulle">
                <img
                    src={base + '/logo.svg'}
                    alt=""
                    class="page-header__logo"
                    width="64"
                    height="64"
                />
            </a>
        {/if}
        <h1>{title}</h1>
    </div>
    {#if subtitle}
        <p>{subtitle}</p>
    {/if}
    {#if children}
        <div class="page-header__actions">{@render children()}</div>
    {/if}
</header>

<style>
.page-header {
    min-width: 0;
    margin-bottom: var(--space-6);
    overflow-wrap: anywhere;
    text-align: center;
}
.page-header--left {
    text-align: left;
}
.page-header__back,
.page-header__title {
    display: flex;
    align-items: center;
    gap: var(--space-3);
    justify-content: center;
}
.page-header__back {
    gap: var(--space-1);
    min-height: 2rem;
    margin: 0 auto var(--space-3);
    width: fit-content;
    font-size: 0.875rem;
    font-weight: 600;
    color: var(--color-muted);
    text-decoration: none;
}
.page-header__back:hover {
    color: var(--accent);
    text-decoration: underline;
}
.page-header--left .page-header__back {
    margin-inline: 0;
}
.page-header--left .page-header__title {
    justify-content: flex-start;
}
.page-header__logo-link {
    flex: none;
}
.page-header__logo {
    display: block;
    width: clamp(2rem, 4vw, 2.5rem);
    height: auto;
}
h1 {
    margin: 0;
    color: var(--color-ink);
    font-size: clamp(1.375rem, 3vw, 2rem);
    font-weight: 750;
    line-height: 1.2;
    letter-spacing: -0.02em;
    text-wrap: balance;
}
[data-size='hero'] h1 {
    font-size: clamp(1.625rem, 3.5vw, 2.5rem);
}
[data-size='compact'] h1 {
    font-size: clamp(1.375rem, 3vw, 1.875rem);
}
p {
    max-width: 42rem;
    margin: var(--space-2) auto 0;
    color: var(--color-muted);
    font-size: 0.875rem;
    line-height: 1.5;
}
.page-header--left p {
    margin-inline: 0;
}
.page-header__actions {
    margin-top: var(--space-4);
}
</style>
