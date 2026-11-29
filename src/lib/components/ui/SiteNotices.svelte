<script lang="ts">
import { Inbox, X } from 'lucide-svelte'
import { onMount, tick } from 'svelte'
import { formatDate, formatFinnishDate } from '$lib/utils/dateUtils.js'
import SupportPoll from './SupportPoll.svelte'

type SiteNotice = { id: string; date: string; title: string; body: string }

const { notices, preview = false }: { notices: SiteNotice[]; preview?: boolean } = $props()
const id = $props.id()
const readKey = 'site-notice-read-ids'
const heading = 'Sivuston viestit'

let container: HTMLDivElement
let launcher: HTMLButtonElement
let closeButton: HTMLButtonElement
let open = $state(false)
let readIds = $state<Set<string> | null>(null)
const orderedNotices = $derived(
    preview && notices.length === 0
        ? [
              {
                  id: 'localhost-preview',
                  date: formatDate(new Date()),
                  title: 'Testiviesti',
                  body: 'Tältä sivuston ylläpidon viesti näyttää.',
              },
          ]
        : [...notices].sort((a, b) => b.date.localeCompare(a.date))
)
const unreadCount = $derived(
    readIds === null ? 0 : notices.filter(({ id }) => !readIds?.has(id)).length
)
const displayedUnreadCount = $derived(preview ? Math.max(1, unreadCount) : unreadCount)
const launcherLabel = $derived(
    displayedUnreadCount > 0
        ? `${heading}, ${displayedUnreadCount} ${displayedUnreadCount === 1 ? 'lukematon viesti' : 'lukematonta viestiä'}`
        : heading
)

function readSavedIds(): string[] {
    try {
        const saved: unknown = JSON.parse(window.localStorage.getItem(readKey) ?? '[]')
        return Array.isArray(saved) ? saved.filter((id) => typeof id === 'string') : []
    } catch {
        return []
    }
}

onMount(() => {
    readIds = new Set(readSavedIds())
})

function close() {
    open = false
    launcher.focus()
}

async function toggle() {
    if (open) {
        close()
        return
    }

    if (notices.length > 0) {
        readIds = new Set([...readSavedIds(), ...(readIds ?? []), ...notices.map(({ id }) => id)])
        try {
            window.localStorage.setItem(readKey, JSON.stringify([...readIds]))
        } catch {
            // Keep the read state for this page when storage is blocked.
        }
    }

    open = true
    await tick()
    if (open) closeButton.focus()
}

function dismissOutside(event: Event) {
    if (open && event.target instanceof Node && !container.contains(event.target)) open = false
}

function handleEscape(event: KeyboardEvent) {
    if (open && event.key === 'Escape' && !event.defaultPrevented) {
        event.preventDefault()
        close()
    }
}
</script>

<svelte:window onpointerdown={dismissOutside} onfocusin={dismissOutside} onkeydown={handleEscape} />

<div class="site-notices" bind:this={container}>
    <button
        type="button"
        class="site-notices__launcher"
        class:site-notices__launcher--unread={displayedUnreadCount > 0}
        aria-label={launcherLabel}
        title={launcherLabel}
        aria-expanded={open}
        aria-controls={`${id}-panel`}
        bind:this={launcher}
        onclick={toggle}
    >
        <Inbox size={20} strokeWidth={1.8} aria-hidden="true" />
        {#if displayedUnreadCount > 0}
            <span class="site-notices__count" aria-hidden="true">
                {displayedUnreadCount > 9 ? '9+' : displayedUnreadCount}
            </span>
        {/if}
    </button>

    <section
        class="site-notices__panel dashboard-theme"
        id={`${id}-panel`}
        aria-labelledby={`${id}-heading`}
        hidden={!open}
    >
        <header class="site-notices__header">
            <h2 id={`${id}-heading`}>{heading}</h2>
            <button
                type="button"
                class="site-notices__close"
                aria-label="Sulje viestit"
                bind:this={closeButton}
                onclick={close}><X size={18} aria-hidden="true" /></button
            >
        </header>

        {#if orderedNotices.length}
            <ul class="site-notices__list">
                {#each orderedNotices as notice (notice.id)}
                    <li>
                        <div class="site-notices__message-header">
                            <h3>{notice.title}</h3>
                            <time datetime={notice.date}>
                                {formatFinnishDate(notice.date, { showWeekday: false })}
                            </time>
                        </div>
                        <p>{notice.body}</p>
                    </li>
                {/each}
            </ul>
        {:else}
            <p class="site-notices__empty">Ei uusia viestejä.</p>
        {/if}

        <SupportPoll />
    </section>
</div>

<style>
.site-notices {
    --notice-right: max(var(--space-4), env(safe-area-inset-right));
    --notice-left: max(var(--space-4), env(safe-area-inset-left));
    position: fixed;
    right: var(--notice-right);
    bottom: var(--site-notices-bottom);
    z-index: 50;
}

.site-notices__launcher {
    --card-radius-sm: 999px;
    position: relative;
    display: grid;
    place-items: center;
    padding: 0;
    width: var(--site-notices-button-size);
    height: var(--site-notices-button-size);
    border: var(--card-border);
    border-radius: var(--card-radius-sm);
    background: var(--color-panel);
    color: var(--accent);
    box-shadow: 0 3px 14px var(--accent-glow);
    cursor: pointer;
}

.site-notices__count {
    position: absolute;
    top: -3px;
    right: -3px;
    display: grid;
    place-items: center;
    min-width: 1.125rem;
    height: 1.125rem;
    padding-inline: 0.2rem;
    border: 1px solid var(--color-legendary-gold-text);
    border-radius: 999px;
    background: linear-gradient(145deg, #fffbea 5%, #e5bd69 38%, #fef3c7 48%, #d7a34a 82%);
    box-shadow: 0 0 0 2px var(--color-panel);
    color: var(--color-ink);
    font-size: 0.625rem;
    font-weight: 800;
    line-height: 1;
    font-variant-numeric: tabular-nums;
}

.site-notices__launcher--unread {
    border-color: var(--accent-tint);
}

.site-notices__launcher:hover {
    border-color: var(--accent-soft);
}

.site-notices__panel {
    position: absolute;
    right: 0;
    bottom: calc(100% + var(--space-2));
    width: min(22rem, calc(100vw - var(--notice-right) - var(--notice-left)));
    --panel-clearance: calc(
        var(--site-notices-clearance) + max(var(--space-4), env(safe-area-inset-top))
    );
    max-height: calc(100vh - var(--panel-clearance));
    max-height: calc(100dvh - var(--panel-clearance));
    overflow-y: auto;
    overscroll-behavior: contain;
    overflow-wrap: anywhere;
    padding: var(--space-4);
    border: var(--card-border);
    border-radius: var(--card-radius);
    background: var(--color-panel);
    box-shadow: 0 6px 24px var(--accent-glow);
    color: var(--color-ink);
    font-size: 0.875rem;
    transform-origin: bottom right;
    transition:
        opacity 0.18s cubic-bezier(0.16, 1, 0.3, 1),
        transform 0.18s cubic-bezier(0.16, 1, 0.3, 1),
        display 0.18s allow-discrete;
}

.site-notices__panel[hidden] {
    display: none;
    opacity: 0;
    transform: translateY(var(--space-2)) scale(0.92);
}

@starting-style {
    .site-notices__panel:not([hidden]) {
        opacity: 0;
        transform: translateY(var(--space-2)) scale(0.92);
    }
}

@media (prefers-reduced-motion: reduce) {
    .site-notices__panel {
        transition: none;
    }
}

.site-notices__header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: var(--space-2);
    margin-bottom: var(--space-2);
}

.site-notices__header h2 {
    font-size: 1rem;
    font-weight: 750;
}

.site-notices__close {
    display: grid;
    place-items: center;
    flex: 0 0 2rem;
    height: 2rem;
    background: var(--accent-ice);
    color: var(--accent);
    cursor: pointer;
}

.site-notices__list {
    display: grid;
    gap: var(--space-3);
    list-style: none;
}

.site-notices__list li {
    padding: var(--space-3);
    border: var(--card-border);
    border-radius: var(--card-radius-sm);
    background: var(--accent-ice);
}

.site-notices__message-header {
    display: flex;
    flex-wrap: wrap;
    justify-content: space-between;
    align-items: baseline;
    gap: 0 var(--space-2);
}

.site-notices__list h3 {
    font-weight: 700;
}

.site-notices__list time {
    font-size: 0.75rem;
}

.site-notices__list time,
.site-notices__empty {
    color: var(--color-muted);
}

.site-notices__list p {
    margin-top: var(--space-1);
    white-space: pre-line;
}
</style>
