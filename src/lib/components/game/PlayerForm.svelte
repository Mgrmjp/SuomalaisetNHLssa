<script lang="ts">
import { Flame, TrendingUp } from 'lucide-svelte'
import { base } from '$app/paths'
import Button from '$lib/components/ui/Button.svelte'
import ControlGroup from '$lib/components/ui/ControlGroup.svelte'
import TeamLogo from '$lib/components/ui/TeamLogo.svelte'
import type { FormRow, PlayerForm } from '$lib/server/playerForm'
import { fiGames } from '$lib/utils/finnishPlural.js'

let { date, finals }: { date: string; finals: number } = $props()
let form = $state<PlayerForm>()
let windowSize = $state(5)
let expanded = $state(false)
let failed = $state(false)
let retry = $state(0)
const hot = $derived(windowSize === 5 ? form?.five : form?.ten)
const format = (day: string) => day.split('-').reverse().join('.')

$effect(() => {
    const requested = date
    // Revalidate when the dashboard reports another final, not on every poll.
    finals
    retry
    const controller = new AbortController()
    failed = false
    expanded = false
    fetch(`${base}/api/player-form/${requested}.json`, {
        signal: controller.signal,
        cache: 'no-cache',
    })
        .then(async (response) => {
            if (!response.ok) throw new Error('Missing rankings')
            const data = await response.json()
            if (data.date !== requested) throw new Error('Wrong date')
            if (!controller.signal.aborted) form = data
        })
        .catch(() => {
            if (!controller.signal.aborted) failed = true
        })
    return () => controller.abort()
})
</script>

{#snippet rows(list: FormRow[], streak: boolean)}
    <ol>
        {#each list as row, i (row.id)}
            <li>
                <span class="rank">{i + 1}</span>
                <TeamLogo team={row.team} size="28" />
                <div class="player">
                    {#if row.slug}
                        <a href={`${base}/pelaajat/${row.slug}/`}>{row.name}</a>
                    {:else}
                        <strong>{row.name}</strong>
                    {/if}
                    <small
                        >{row.team} · {row.goals} + {row.points - row.goals}{streak
                            ? ` = ${row.points}`
                            : ` · ${fiGames(row.games)}`}</small
                    >
                </div>
                <div class="metric">
                    <strong>{streak ? row.games : row.points}</strong>
                    <small>{streak ? 'ottelua' : row.points === 1 ? 'piste' : 'pistettä'}</small>
                </div>
            </li>
        {/each}
    </ol>
{/snippet}

{#if failed}
    <div class="view-toolbar ui-surface failure">
        Kuntotilastoja ei voitu ladata.
        <Button onclick={() => retry++}>Yritä uudelleen</Button>
    </div>
{:else if form?.date === date && form.through && hot}
    <div class="form-grid">
        <section class="ui-surface" aria-labelledby="hot-title">
            <h2 class="section-title" id="hot-title">
                <Flame size={22} aria-hidden="true" />Kuumimmat pelaajat
            </h2>
            <div class="tools">
                <span>Eniten pisteitä</span>
                <ControlGroup label="Viimeisimmät ottelut">
                    {#each [5, 10] as n}
                        <Button selected={windowSize === n} onclick={() => (windowSize = n)}
                            >{fiGames(n)}</Button
                        >
                    {/each}
                </ControlGroup>
            </div>
            <div aria-live="polite">
                {#if hot.length}
                    {@render rows(hot, false)}
                {:else}
                    <p>Ei vielä pisteitä.</p>
                {/if}
            </div>
        </section>
        <section class="ui-surface" aria-labelledby="streak-title">
            <h2 class="section-title" id="streak-title">
                <TrendingUp size={22} aria-hidden="true" />Käynnissä olevat pisteputket
            </h2>
            <div class="tools">Pisteitä vähintään kahdessa peräkkäisessä ottelussa</div>
            {#if form.streaks.length}
                {@render rows(expanded ? form.streaks : form.streaks.slice(0, 5), true)}
                {#if form.streaks.length > 5}
                    <Button aria-expanded={expanded} onclick={() => (expanded = !expanded)}
                        >{expanded
                            ? 'Näytä vähemmän'
                            : `Näytä kaikki (${form.streaks.length})`}</Button
                    >
                {/if}
            {:else}
                <p>Ei käynnissä olevia pisteputkia.</p>
            {/if}
        </section>
        <p class="note">
            Mukana kenttäpelaajien päättyneet ottelut {format(form.through)} asti. Maalit + syötöt näkyvät
            pelaajan nimen alla.
        </p>
    </div>
{/if}

<style>
.form-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: var(--space-4);
}
section,
.failure {
    padding: var(--card-padding-y) var(--card-padding-x);
}
h2,
.tools {
    display: flex;
    align-items: center;
    gap: 0.5rem;
}
h2 :global(svg) {
    flex: none;
    color: var(--accent);
}
.tools {
    flex-wrap: wrap;
    justify-content: space-between;
    min-height: 3rem;
    margin: 0.5rem 0;
    color: var(--color-muted);
    font-size: 0.84rem;
    line-height: 1.4;
}
ol {
    margin: 0;
    padding: 0;
    list-style: none;
}
li {
    display: grid;
    grid-template-columns: 1rem 28px minmax(0, 1fr) auto;
    gap: 0.65rem;
    align-items: center;
    min-height: 4rem;
    padding: 0.45rem 0.2rem;
    border-top: var(--card-border);
}
.rank,
.metric {
    font-variant-numeric: tabular-nums;
    text-align: center;
    color: var(--accent);
    font-weight: 700;
}
.player {
    display: grid;
    gap: 0.15rem;
    overflow-wrap: anywhere;
    line-height: 1.25;
    font-size: 0.95rem;
}
a {
    color: var(--accent-ink);
    font-weight: 700;
    text-decoration: underline;
    text-underline-offset: 0.18em;
    text-decoration-color: var(--accent-soft);
}
a:hover {
    color: var(--accent);
}
small,
p {
    font-size: 0.8rem;
    color: var(--color-muted);
    font-weight: 500;
    line-height: 1.4;
}
.metric {
    display: grid;
    min-width: 3.75rem;
    background: var(--accent-ice);
    padding: 0.3rem;
    border-radius: var(--card-radius-sm);
}
.metric strong {
    font: italic 700 1.35rem/1 var(--font-sport);
}
.metric small {
    font-size: 0.73rem;
}
.note {
    grid-column: 1/-1;
    margin: 0;
    text-align: center;
}
@media (max-width: 780px) {
    .form-grid {
        grid-template-columns: minmax(0, 1fr);
    }
}
</style>
