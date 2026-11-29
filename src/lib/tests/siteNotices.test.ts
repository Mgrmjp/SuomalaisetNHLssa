import { mount, tick, unmount } from 'svelte'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import SiteNotices from '$lib/components/ui/SiteNotices.svelte'
import configuredNotices from '$lib/config/site-notices.json'

vi.mock('lucide-svelte', () => ({ Inbox: () => {}, X: () => {} }))

const firstNotice = { id: 'first', date: '2026-11-28', title: 'Ensimmäinen', body: 'Viesti' }
const secondNotice = { id: 'second', date: '2026-11-29', title: 'Uudempi', body: '<b>Teksti</b>' }
const readKey = 'site-notice-read-ids'
const pollKey = 'site-support-interest-v1'

let saved: Map<string, string>
let target: HTMLDivElement
let component: ReturnType<typeof mount> | undefined
let script: HTMLScriptElement | undefined
const count = vi.fn()

beforeEach(() => {
    saved = new Map()
    vi.stubGlobal('localStorage', {
        getItem: (key: string) => saved.get(key) ?? null,
        setItem: (key: string, value: string) => saved.set(key, value),
    })
    count.mockReset()
    vi.stubGlobal('goatcounter', { count })
    target = document.createElement('div')
    document.body.append(target)
})

afterEach(async () => {
    if (component) await unmount(component)
    component = undefined
    script?.remove()
    script = undefined
    target.remove()
    vi.unstubAllGlobals()
})

async function render(notices: (typeof firstNotice)[] = [], preview = false) {
    if (component) await unmount(component)
    component = mount(SiteNotices, { target, props: { notices, preview } })
    await tick()
}

function launcher() {
    return target.querySelector<HTMLButtonElement>('.site-notices__launcher')!
}

function visibleCount() {
    return launcher().querySelector('.site-notices__count')?.textContent?.trim()
}

function panel() {
    return target.querySelector<HTMLElement>('.site-notices__panel')!
}

async function openPanel() {
    launcher().click()
    await tick()
}

function choices() {
    return [...target.querySelectorAll<HTMLButtonElement>('.support-poll__answers button')]
}

describe('site notices', () => {
    it('has unique message IDs and valid publication dates in the admin file', () => {
        const notices: (typeof firstNotice)[] = configuredNotices
        expect(Array.isArray(notices)).toBe(true)
        expect(new Set(notices.map(({ id }) => id)).size).toBe(notices.length)
        for (const { id, date, title, body } of notices) {
            expect(date).toMatch(/^\d{4}-\d{2}-\d{2}$/)
            expect(new Date(date).toISOString().slice(0, 10)).toBe(date)
            for (const value of [id, title, body]) expect(value.trim()).not.toBe('')
        }
    })

    it('starts closed, renders plain text newest first and remembers read messages', async () => {
        saved.set(readKey, '{')
        await render([firstNotice, secondNotice])
        expect(panel().hidden).toBe(true)
        expect(launcher().getAttribute('aria-label')).toBe(
            'Sivuston viestit, 2 lukematonta viestiä'
        )
        expect(visibleCount()).toBe('2')

        await openPanel()
        expect(panel().hidden).toBe(false)
        expect(launcher().getAttribute('aria-expanded')).toBe('true')
        expect([...panel().querySelectorAll('li h3')].map((node) => node.textContent)).toEqual([
            'Uudempi',
            'Ensimmäinen',
        ])
        expect(panel().querySelector('time')?.textContent).toBe('29.11.2026')
        expect(panel().querySelector('li p')?.textContent).toBe('<b>Teksti</b>')
        expect(visibleCount()).toBeUndefined()
        expect(count).not.toHaveBeenCalled()

        await render([firstNotice, { ...secondNotice, body: 'Tarkennettu viesti' }])
        expect(panel().hidden).toBe(true)
        expect(visibleCount()).toBeUndefined()
        await render([firstNotice, { ...secondNotice, id: 'third' }])
        expect(panel().hidden).toBe(true)
        expect(visibleCount()).toBe('1')
    })

    it('opens on request and handles keyboard and outside dismissal without stealing focus', async () => {
        await render()
        await openPanel()
        expect(panel().textContent).toContain('Ei uusia viestejä.')
        expect(visibleCount()).toBeUndefined()
        const close = panel().querySelector<HTMLButtonElement>('button[aria-label]')!
        expect(document.activeElement).toBe(close)
        close.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
        await tick()
        expect(panel().hidden).toBe(true)
        expect(document.activeElement).toBe(launcher())

        await openPanel()
        close.click()
        await tick()
        expect(panel().hidden).toBe(true)
        expect(document.activeElement).toBe(launcher())

        await openPanel()
        const outside = document.createElement('button')
        target.append(outside)
        outside.dispatchEvent(new Event('pointerdown', { bubbles: true }))
        outside.focus()
        await tick()
        expect(panel().hidden).toBe(true)
        expect(document.activeElement).toBe(outside)
    })

    it('keeps the local preview unread after opening and does not save the sample', async () => {
        await render([], true)
        expect(panel().hidden).toBe(true)
        expect(visibleCount()).toBe('1')
        expect(launcher().getAttribute('aria-label')).toBe('Sivuston viestit, 1 lukematon viesti')
        await openPanel()
        expect(panel().querySelector('li h3')?.textContent).toBe('Testiviesti')
        expect(visibleCount()).toBe('1')
        expect(saved.has(readKey)).toBe(false)

        await render([firstNotice], true)
        await openPanel()
        expect(panel().querySelector('li h3')?.textContent).toBe(firstNotice.title)
        expect(visibleCount()).toBe('1')
    })
})

describe('support poll', () => {
    it.each([
        { answer: 'yes', label: 'Kyllä' },
        { answer: 'maybe', label: 'Ehkä' },
        { answer: 'no', label: 'En' },
    ])('remembers $answer and counts it once', async ({ answer, label }) => {
        await render()
        await openPanel()
        expect(panel().querySelector('a')).toBeNull()
        const buttons = choices()
        expect(buttons.map((button) => button.textContent)).toEqual(['Kyllä', 'Ehkä', 'En'])
        const button = buttons.find((button) => button.textContent === label)!
        button.focus()
        button.click()
        button.click()
        await tick()
        expect(saved.get(pollKey)).toBe(answer)
        expect(count).toHaveBeenCalledExactlyOnceWith({
            path: `${pollKey}-${answer}`,
            title: `Sivuston tukeminen – ${label}`,
            event: true,
            referrer: '',
        })
        const confirmation = panel().querySelector('[role="status"]')
        expect(confirmation?.textContent).toBe('Kiitos vastauksestasi.')
        await vi.waitFor(() => expect(document.activeElement).toBe(confirmation))
        await render()
        await openPanel()
        expect(choices()).toHaveLength(0)
        expect(count).toHaveBeenCalledTimes(1)
    })

    it('uses an answer saved in another tab without counting again', async () => {
        await render()
        await openPanel()
        saved.set(pollKey, 'no')
        choices()[0]!.click()
        await tick()
        expect(saved.get(pollKey)).toBe('no')
        expect(choices()).toHaveLength(0)
        expect(count).not.toHaveBeenCalled()
    })

    it('keeps the current-page answer and read state when storage and analytics are blocked', async () => {
        const unavailable = () => {
            throw new Error('Unavailable')
        }
        vi.stubGlobal('localStorage', { getItem: unavailable, setItem: unavailable })
        count.mockImplementation(unavailable)
        await render([firstNotice])
        await openPanel()
        choices()[0]!.click()
        await tick()
        launcher().click()
        await tick()
        expect(visibleCount()).toBeUndefined()
        await openPanel()
        expect(choices()).toHaveLength(0)
        expect(panel().querySelector('[role="status"]')?.textContent).toBe('Kiitos vastauksestasi.')
        expect(count).toHaveBeenCalledTimes(1)
    })

    it('counts a choice when the existing analytics script finishes loading', async () => {
        vi.stubGlobal('goatcounter', undefined)
        script = document.createElement('script')
        script.setAttribute('data-goatcounter', '')
        document.head.append(script)
        await render()
        await openPanel()
        choices()[1]!.click()
        await tick()
        expect(saved.get(pollKey)).toBe('maybe')
        expect(count).not.toHaveBeenCalled()
        vi.stubGlobal('goatcounter', { count })
        script.dispatchEvent(new Event('load'))
        script.dispatchEvent(new Event('load'))
        expect(count).toHaveBeenCalledTimes(1)
    })
})
