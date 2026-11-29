<script lang="ts">
import { onMount, tick } from 'svelte'
import Button from './Button.svelte'

const answers = [
    { value: 'yes', label: 'Kyllä' },
    { value: 'maybe', label: 'Ehkä' },
    { value: 'no', label: 'En' },
] as const

type Answer = (typeof answers)[number]
type AnalyticsWindow = Window & {
    goatcounter?: {
        count?: (event: { path: string; title: string; referrer: string; event: true }) => void
    }
}

const pollKey = 'site-support-interest-v1'
const id = $props.id()
const questionId = `${id}-question`
let answer = $state<Answer['value'] | undefined>()
let confirmation: HTMLParagraphElement
let pendingAnalytics: AbortController | undefined

function readSavedAnswer() {
    try {
        const saved = window.localStorage.getItem(pollKey)
        return answers.find(({ value }) => value === saved)?.value
    } catch {
        return undefined
    }
}

onMount(() => {
    answer = readSavedAnswer()
    return () => pendingAnalytics?.abort()
})

function countAnswer({ value, label }: Answer) {
    const analytics = window as AnalyticsWindow
    const send = () => {
        try {
            analytics.goatcounter?.count?.({
                path: `${pollKey}-${value}`,
                title: `Sivuston tukeminen – ${label}`,
                referrer: '',
                event: true,
            })
        } catch {
            // The local answer still works when analytics is unavailable.
        }
    }

    if (typeof analytics.goatcounter?.count === 'function') {
        send()
    } else {
        pendingAnalytics = new AbortController()
        document.querySelector('script[data-goatcounter]')?.addEventListener('load', send, {
            once: true,
            signal: pendingAnalytics.signal,
        })
    }
}

async function submit(choice: Answer) {
    if (answer) return

    // Check again in case the visitor answered in another tab since this one opened.
    const saved = readSavedAnswer()
    answer = saved ?? choice.value
    if (!saved) {
        try {
            window.localStorage.setItem(pollKey, answer)
        } catch {
            // Keep the answer for this page when storage is blocked.
        }
        countAnswer(choice)
    }

    await tick()
    confirmation?.focus({ preventScroll: true })
}
</script>

<section class="support-poll" aria-labelledby={questionId}>
    <h3 id={questionId}>Harkitsisitko sivuston tukemista, jos siitä on ollut sinulle hyötyä?</h3>
    <p role="status" tabindex="-1" bind:this={confirmation} hidden={!answer}>
        {answer ? 'Kiitos vastauksestasi.' : ''}
    </p>
    {#if !answer}
        <p>Vastaukset lasketaan yhteen.</p>
        <div class="support-poll__answers">
            {#each answers as choice (choice.value)}
                <Button onclick={() => submit(choice)}>{choice.label}</Button>
            {/each}
        </div>
    {/if}
</section>

<style>
.support-poll {
    margin-top: var(--space-4);
    padding-top: var(--space-3);
    border-top: var(--card-border);
}

h3 {
    font-weight: 650;
}

p {
    margin-top: var(--space-1);
    color: var(--color-muted);
}

.support-poll__answers {
    display: flex;
    flex-wrap: wrap;
    gap: var(--space-2);
    margin-top: var(--space-3);
}

.support-poll__answers :global(button) {
    flex: 1 0 auto;
}
</style>
