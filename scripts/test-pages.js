#!/usr/bin/env node
/**
 * Public route smoke checks and responsive screenshots.
 * TEST_URL selects dev/preview; UI_SCREENSHOT_DIR enables visual review artifacts.
 */
import assert from 'node:assert/strict'
import { mkdir, readFile } from 'node:fs/promises'
import { join } from 'node:path'
import puppeteer from 'puppeteer'
import { isProspectsPath, PROSPECTS_ENABLED } from '../src/lib/config/features.js'

const baseUrl = process.env.TEST_URL || 'http://localhost:3000'
const screenshotDir = process.env.UI_SCREENSHOT_DIR
const articles = JSON.parse(await readFile('static/data/articles.json', 'utf8'))
const routes = [
    '/',
    '/sarjataulukko/',
    '/joukkueet/',
    '/pisteporssi/',
    '/pelaajat/',
    '/pelaajat/sebastian-aho/',
    '/lupaukset/',
    '/drafts/',
    '/mestaruudet/',
    '/scouting/',
    '/scouting/oliver-suvanto/',
    '/siirrot/',
    '/tietoa/',
    '/viikkokatsaus/',
    ...(articles[0]?.slug ? [`/viikkokatsaus/${articles[0].slug}/`] : []),
].filter((path) => PROSPECTS_ENABLED || !isProspectsPath(path))
if (screenshotDir) await mkdir(screenshotDir, { recursive: true })
const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
})
const failures = []
const snapshot = JSON.parse(await readFile('static/data/standings.json', 'utf8'))
const gameDate = '2026-11-06'

async function visit(page, path) {
    const response = await page.goto(baseUrl + path, {
        waitUntil: 'domcontentloaded',
        timeout: 60000,
    })
    assert(response && response.status() < 400, `HTTP ${response?.status()} at ${path}`)
    await page.waitForSelector('main', { timeout: 15000 })
    await new Promise((resolve) => setTimeout(resolve, 800))
}
try {
    for (const width of process.env.UI_STATES_ONLY ? [] : [375, 768, 1440]) {
        let navTop
        for (const path of routes) {
            const page = await browser.newPage()
            const errors = []
            page.on('pageerror', (error) => errors.push(error.message))
            await page.setViewport({ width, height: 960 })
            try {
                await visit(page, path)
                if (path === '/sarjataulukko/')
                    await page.waitForSelector('.standings-table tbody tr', { timeout: 10000 })
                if (path === '/')
                    await page.waitForFunction(() => !document.querySelector('.card--skeleton'), {
                        timeout: 20000,
                    })
                if (path === '/joukkueet/') {
                    await page.waitForSelector('.team-card', { timeout: 10000 })
                    const count = await page.$$eval('.team-card .player-row', (rows) => rows.length)
                    const summary = await page.$eval('.roster-header p', (node) => node.textContent)
                    assert(summary.includes(` ${count} aktiivista`))
                }
                const geometry = await page.evaluate(() => ({
                    width: document.documentElement.clientWidth,
                    scrollWidth: document.documentElement.scrollWidth,
                    navTop: document.querySelector('.nav-tabs-list')?.getBoundingClientRect().top,
                    clippedNames: [
                        ...document.querySelectorAll(
                            '.player-row .player-name,.player-row .player-team,.nav-tab-item'
                        ),
                    ].some((node) => node.scrollWidth > node.clientWidth + 1),
                    navHeight: document.querySelector('.nav-tabs-list')?.getBoundingClientRect()
                        .height,
                    surface: [...document.querySelectorAll('.ui-surface, .panel')]
                        .slice(0, 8)
                        .map((node) => {
                            const style = getComputedStyle(node)
                            const radii = style
                                .getPropertyValue('--card-radius')
                                .trim()
                                .split(/\s+/)
                                .map(Number.parseFloat)
                            return {
                                top: Number.parseFloat(style.borderTopLeftRadius),
                                bottom: Number.parseFloat(style.borderBottomLeftRadius),
                                expectedTop: radii[0],
                                expectedBottom: radii[3] ?? radii[1] ?? radii[0],
                            }
                        }),
                    overflowing: [...document.querySelectorAll('main *')]
                        .filter((node) => {
                            const rect = node.getBoundingClientRect()
                            return (
                                rect.width > 0 &&
                                rect.right > innerWidth + 2 &&
                                !node.closest('.ui-table-scroll, .overflow-x-auto, .nav-tabs-list')
                            )
                        })
                        .slice(0, 6)
                        .map((node) => node.className),
                }))
                assert(
                    geometry.scrollWidth <= width + 2,
                    `Page overflow ${geometry.scrollWidth}/${width}: ${JSON.stringify(geometry.overflowing)}`
                )
                assert(
                    !geometry.navHeight || geometry.navHeight <= 58,
                    'Navigation stays in one scrollable row'
                )
                if (geometry.navTop != null) {
                    navTop ??= geometry.navTop
                    assert.equal(geometry.navTop, navTop, 'Navigation stays aligned across routes')
                }
                assert(!geometry.clippedNames, 'Navigation labels and roster names fit')
                for (const surface of geometry.surface) {
                    assert.equal(
                        surface.top,
                        surface.expectedTop,
                        'Surface follows its active radius token'
                    )
                    assert.equal(
                        surface.bottom,
                        surface.expectedBottom,
                        'Surface follows its active radius token'
                    )
                }
                assert.deepEqual(errors, [], 'Runtime errors')
                if (!PROSPECTS_ENABLED)
                    assert.equal(
                        await page.$$eval(
                            'a[href]',
                            (links) =>
                                links.filter((link) =>
                                    /\/(lupaukset|prospects|drafts|scouting)(\/|$)/.test(
                                        new URL(link.href).pathname
                                    )
                                ).length
                        ),
                        0,
                        'Disabled section has no public links'
                    )
                const tables = await page.$$eval('.ui-table-scroll', (regions) =>
                    regions.map((region) => ({
                        caption: region.querySelector('caption')?.textContent.trim(),
                        label: region.getAttribute('aria-label'),
                        focusable: region.tabIndex === 0,
                    }))
                )
                for (const table of tables)
                    assert(
                        table.caption && table.label && table.focusable,
                        'Tables are labelled and keyboard scrollable'
                    )
                const firstLink = await page.$('.nav-tab-item')
                if (firstLink) {
                    await firstLink.focus()
                    assert(
                        await firstLink.evaluate(
                            (node) => parseFloat(getComputedStyle(node).outlineWidth) > 0
                        ),
                        'Keyboard focus visible'
                    )
                }
                await page.evaluate(() => document.activeElement?.blur())
                if (screenshotDir) {
                    const slug =
                        path === '/' ? 'dashboard' : path.replaceAll('/', '-').replace(/^-|-$/g, '')
                    await page.screenshot({ path: join(screenshotDir, `${slug}-${width}.png`) })
                }
                console.log(`PASS ${width} ${path}`)
            } catch (error) {
                failures.push(`${width} ${path}: ${error.message}`)
                console.log(`FAIL ${failures.at(-1)}`)
            } finally {
                await page.close()
            }
        }
    }

    // Shared buttons preserve native keyboard activation and feature callbacks.
    if (PROSPECTS_ENABLED) {
        const prospectsPage = await browser.newPage()
        await visit(prospectsPage, '/lupaukset/')
        await prospectsPage.waitForSelector('[aria-label="Kenttäpelaajien järjestys"] button')
        const goalsSelector = '[aria-label="Kenttäpelaajien järjestys"] button:nth-child(2)'
        await prospectsPage.focus(goalsSelector)
        await prospectsPage.keyboard.press('Space')
        await prospectsPage.waitForFunction(
            (selector) => document.querySelector(selector)?.textContent.includes('↓'),
            {},
            goalsSelector
        )
        assert.equal(
            await prospectsPage.$eval(goalsSelector, (button) =>
                button.getAttribute('aria-pressed')
            ),
            'true'
        )
        await prospectsPage.keyboard.press('Enter')
        await prospectsPage.waitForFunction(
            (selector) => document.querySelector(selector)?.textContent.includes('↑'),
            {},
            goalsSelector
        )
        await prospectsPage.click('[aria-label="Pelaajatyyppi"] button:nth-child(3)')
        await prospectsPage.waitForSelector('#ranking-source', { visible: true })
        assert.equal(
            await prospectsPage.$eval(
                '[aria-label="Pelaajatyyppi"] button:nth-child(3)',
                (button) => button.getAttribute('aria-pressed')
            ),
            'true'
        )
        await prospectsPage.close()
    } else {
        const disabledPage = await browser.newPage()
        for (const path of [
            '/lupaukset/',
            '/prospects/',
            '/drafts/',
            '/scouting/',
            '/scouting/oliver-suvanto/',
        ]) {
            const prospectRequests = []
            const record = (request) => {
                if (
                    /data\/(finnish_prospects|finnish_draft_rankings|leagues\/)/.test(request.url())
                )
                    prospectRequests.push(request.url())
            }
            disabledPage.on('request', record)
            await visit(disabledPage, path)
            assert.equal(new URL(disabledPage.url()).pathname, '/', 'Disabled route redirects home')
            assert.deepEqual(prospectRequests, [], 'Disabled route does not fetch section data')
            disabledPage.off('request', record)
        }
        const sitemap = await (await fetch(baseUrl + '/sitemap.xml')).text()
        assert(
            !/<loc>[^<]*\/(lupaukset|prospects|drafts|scouting)(\/|<)/.test(sitemap),
            'Disabled section is absent from sitemap'
        )
        await disabledPage.close()
        console.log('PASS disabled section navigation, direct routes, data requests and sitemap')
    }

    const directoryPage = await browser.newPage()
    await visit(directoryPage, '/pelaajat/')
    await directoryPage.waitForSelector('.player-directory-card')
    await directoryPage.type('input[type="text"]', 'no-such-player-928412')
    await directoryPage.waitForFunction(() =>
        document.body.innerText.includes('Pelaajia ei löytynyt')
    )
    assert.equal(await directoryPage.$$eval('.player-directory-card', (cards) => cards.length), 0)
    await directoryPage.focus('input[type="text"]')
    await directoryPage.keyboard.down('Control')
    await directoryPage.keyboard.press('A')
    await directoryPage.keyboard.up('Control')
    await directoryPage.keyboard.press('Backspace')
    await directoryPage.waitForSelector('.player-directory-card')
    await directoryPage.close()

    const tablePage = await browser.newPage()
    await tablePage.setViewport({ width: 375, height: 960 })
    await visit(tablePage, '/pisteporssi/')
    assert(
        await tablePage.$eval(
            '.leaderboard-table tbody .points-cell',
            (cell) => cell.getBoundingClientRect().right <= innerWidth
        ),
        'Points are visible before scrolling'
    )
    await tablePage.focus('.ui-table-scroll')
    await tablePage.keyboard.press('ArrowRight')
    await tablePage.waitForFunction(
        () => document.querySelector('.ui-table-scroll')?.scrollLeft > 0
    )
    await tablePage.close()
    console.log('PASS keyboard sorting/filtering, search empty state and table scrolling')

    // Initial HTML and pending date requests show cards instead of a premature empty state.
    for (const width of [375, 1440]) {
        const loadingPage = await browser.newPage()
        await loadingPage.setViewport({ width, height: 960 })
        await loadingPage.setJavaScriptEnabled(false)
        await visit(loadingPage, `/?date=${gameDate}`)
        assert.equal(await loadingPage.$$eval('.card--skeleton', (nodes) => nodes.length), 4)

        let releaseResults
        const pendingResults = new Promise((resolve) => {
            releaseResults = resolve
        })
        const fallbackRequests = []
        await loadingPage.setRequestInterception(true)
        loadingPage.on('request', async (request) => {
            if (/\/data\/(daily-news|upcoming-finnish-games)\.json/.test(request.url())) {
                fallbackRequests.push(request.url())
            }
            if (request.url().includes(`/data/prepopulated/games/${gameDate}.json`)) {
                await pendingResults
            }
            await request.continue()
        })
        await loadingPage.setJavaScriptEnabled(true)
        await visit(loadingPage, `/?date=${gameDate}`)
        await loadingPage.waitForSelector('.scoring-list[aria-busy="true"]')
        assert.equal(
            await loadingPage.$$eval(
                '.card--skeleton',
                (nodes) => nodes.filter((node) => node.getBoundingClientRect().height > 0).length
            ),
            width < 768 ? 2 : 4
        )
        assert(
            await loadingPage.$$eval('.skeleton-card__name', (nodes) =>
                nodes
                    .filter(
                        (node) => node.closest('.card--skeleton').getBoundingClientRect().height > 0
                    )
                    .every((node) => node.getBoundingClientRect().width > 40)
            )
        )
        assert.equal(await loadingPage.$('.card--skeleton button, .card--skeleton a'), null)
        await loadingPage.emulateMediaFeatures([
            { name: 'prefers-reduced-motion', value: 'reduce' },
        ])
        assert.equal(
            await loadingPage.$eval(
                '.card--skeleton',
                (node) => getComputedStyle(node, '::after').animationName
            ),
            'none'
        )
        if (screenshotDir)
            await loadingPage.screenshot({
                path: join(screenshotDir, `loading-cards-${width}.png`),
            })
        releaseResults()
        await loadingPage.waitForSelector('.scoring-list__grid .game-player-card')
        assert.equal(await loadingPage.$('.card--skeleton'), null)
        assert.deepEqual(fallbackRequests, [])
        await loadingPage.close()
    }
    console.log('PASS initial/loading skeleton cards, responsive layout and reduced motion')

    // The date picker stays compact and historical game cards remain interactive.
    for (const width of [375, 768, 1440]) {
        const dashboard = await browser.newPage()
        // Keep the fixture in the recent-results window for the visibility retry test.
        await dashboard.evaluateOnNewDocument((date) => {
            const now = new Date(`${date}T12:00:00`).getTime()
            window.Date = class extends Date {
                constructor(...args) {
                    super(...(args.length ? args : [now]))
                }
                static now() {
                    return now
                }
            }
        }, gameDate)
        await dashboard.setViewport({ width, height: 960 })
        await visit(dashboard, `/?date=${gameDate}`)
        await dashboard.click('[aria-label="Avaa kalenteri"]')
        await dashboard.waitForSelector('.calendar-month')
        assert(
            await dashboard.$eval(
                '.calendar-month',
                (node) => node.getBoundingClientRect().width <= 360
            ),
            'Compact calendar'
        )
        await dashboard.$$eval(
            '.calendar-month__day:not(.calendar-month__day--other-month)',
            (days) =>
                days
                    .find(
                        (day) =>
                            day.querySelector('.calendar-month__day-number')?.textContent.trim() ===
                            '5'
                    )
                    ?.click()
        )
        await dashboard.waitForFunction(
            () => new URL(location.href).searchParams.get('date') === '2026-11-05'
        )
        await dashboard.click('[aria-label="Avaa kalenteri"]')
        await dashboard.$$eval(
            '.calendar-month__day:not(.calendar-month__day--other-month)',
            (days) =>
                days
                    .find(
                        (day) =>
                            day.querySelector('.calendar-month__day-number')?.textContent.trim() ===
                            '6'
                    )
                    ?.click()
        )
        await dashboard.waitForFunction(
            (date) => new URL(location.href).searchParams.get('date') === date,
            {},
            gameDate
        )
        const card = '.scoring-list__grid .game-player-card'
        await dashboard.waitForSelector(card + ' .card__name', { visible: true, timeout: 15000 })
        await dashboard.$eval(card, (node) => node.scrollIntoView({ block: 'center' }))
        await dashboard.click(card + ' .card__footer-hint')
        await dashboard.waitForSelector(card + '.flipped')
        assert(
            await dashboard.$eval(card + ' .game-card:not(.card--back)', (node) => node.inert),
            'The inactive summary cannot receive focus or clicks'
        )
        assert.equal(
            await dashboard.$eval(
                card + ' .game-player-card__inner',
                (node) => getComputedStyle(node).transform
            ),
            'none',
            'Switching stats keeps the card flat'
        )
        await new Promise((resolve) => setTimeout(resolve, 900))
        await dashboard.focus(card + ' .card--back')
        await dashboard.keyboard.press('Enter')
        await dashboard.waitForFunction(
            (selector) => !document.querySelector(selector)?.classList.contains('flipped'),
            {},
            card
        )
        await new Promise((resolve) => setTimeout(resolve, 900))
        await dashboard.evaluate(() => document.activeElement?.blur())
        if (screenshotDir)
            await dashboard.screenshot({
                path: join(screenshotDir, `dashboard-results-${width}.png`),
            })
        await dashboard.click(card + ' .card__stats-btn')
        await dashboard.waitForSelector('.player-details-dialog')
        assert.equal(
            await dashboard.$(card + '.flipped'),
            null,
            'Opening details does not flip the card'
        )
        assert(
            await dashboard.$eval(
                '.player-details-dialog',
                (node) => node.getBoundingClientRect().right <= innerWidth
            ),
            'Modal fits viewport'
        )
        if (screenshotDir)
            await dashboard.screenshot({ path: join(screenshotDir, `player-modal-${width}.png`) })
        await dashboard.click('[aria-label="Sulje pelaajan lisätiedot"]')

        await dashboard.emulateMediaFeatures([{ name: 'prefers-reduced-motion', value: 'reduce' }])
        await dashboard.click(card + ' .game-card:not(.card--back) .card__footer-hint')
        await dashboard.waitForSelector(card + '.flipped')
        assert.equal(
            await dashboard.$eval(
                card,
                (node) =>
                    node
                        .getAnimations({ subtree: true })
                        .filter((animation) =>
                            animation.effect
                                .getKeyframes()
                                .some((frame) => frame.height || frame.opacity)
                        ).length
            ),
            0,
            'Reduced motion switches views without animation'
        )
        await dashboard.focus(card + ' .card--back')
        await dashboard.keyboard.press('Enter')
        await dashboard.waitForFunction(
            (selector) => !document.querySelector(selector).classList.contains('flipped'),
            {},
            card
        )
        await dashboard.emulateMediaFeatures([])

        // Recovery notices retain the cards and support keyboard retry.
        const names = await dashboard.$$eval('.card__name-label', (nodes) =>
            nodes.map((node) => node.textContent)
        )
        let failRefresh = true
        await dashboard.setRequestInterception(true)
        dashboard.on('request', (request) =>
            failRefresh && request.url().includes(`/data/prepopulated/games/${gameDate}.json`)
                ? request.respond({ status: 503, body: '{}' })
                : request.continue()
        )
        await dashboard.evaluate(() => document.dispatchEvent(new Event('visibilitychange')))
        await dashboard.waitForSelector('.ui-notice--recovery[role="status"]')
        assert.deepEqual(
            await dashboard.$$eval('.card__name-label', (nodes) =>
                nodes.map((node) => node.textContent)
            ),
            names
        )
        if (screenshotDir)
            await dashboard.screenshot({
                path: join(screenshotDir, `dashboard-recovery-${width}.png`),
            })
        failRefresh = false
        await dashboard.focus('.ui-notice--recovery button')
        await dashboard.keyboard.press('Enter')
        await dashboard.waitForSelector('.ui-notice--recovery', { hidden: true })
        assert.deepEqual(
            await dashboard.$$eval('.card__name-label', (nodes) =>
                nodes.map((node) => node.textContent)
            ),
            names
        )
        await dashboard.close()
    }
    console.log('PASS compact calendar, result card flip and player modal')

    // Compact rows share the cards' data and controls and persist across page/date loads.
    for (const width of [320, 768, 1440]) {
        const context = await browser.createBrowserContext()
        const compactPage = await context.newPage()
        await compactPage.setViewport({ width, height: 960 })
        await visit(compactPage, '/?date=2026-11-07')
        await compactPage.waitForSelector('.game-player-card')
        assert.equal(
            await compactPage.$eval('#scoringList', (node) => node.dataset.viewMode),
            'cards'
        )
        await compactPage.click('.scoring-list__view button:nth-child(2)')
        await compactPage.waitForSelector('#scoringList[data-view-mode="compact"]')
        assert.equal(await compactPage.$('.scoring-list__more'), null)
        const rows = await compactPage.$$eval('.game-player-card', (nodes) =>
            nodes.map((node) => ({
                height: node.getBoundingClientRect().height,
                width: node.getBoundingClientRect().width,
                hasStats: !!node.querySelector('.card__scoring, .card__save-content'),
            }))
        )
        assert(rows.length > 8, 'Compact mode shows every participating player')
        if (width < 768)
            assert.equal(
                await compactPage.$$eval('.mobile-ad-container', (nodes) => nodes.length),
                2,
                'Compact rows keep ads between positions'
            )
        assert(rows.every((row) => row.height > 0 && row.height < 170 && row.hasStats))
        assert(await compactPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth))
        assert.equal(
            await compactPage.$eval('.scoring-list__view button:nth-child(2)', (node) =>
                node.getAttribute('aria-pressed')
            ),
            'true'
        )
        if (screenshotDir)
            await compactPage.screenshot({ path: join(screenshotDir, `compact-rows-${width}.png`) })

        const firstRow = '.scoring-list__grid .game-player-card'
        await compactPage.click(firstRow + ' .card__stats-btn')
        await compactPage.waitForSelector('.player-details-dialog')
        await compactPage.click('[aria-label="Sulje pelaajan lisätiedot"]')
        await compactPage.click(firstRow + ' .card__footer-hint')
        await compactPage.waitForSelector(firstRow + '.flipped')
        await compactPage.focus(firstRow + ' .card--back')
        await compactPage.keyboard.press('Enter')
        await compactPage.waitForFunction(
            (selector) => !document.querySelector(selector).classList.contains('flipped'),
            {},
            firstRow
        )

        await compactPage.select('.scoring-list__controls select', 'forwards')
        assert.equal(
            await compactPage.$('.scoring-list__section-title[data-position="defenders"]'),
            null
        )
        const sort = await compactPage.$$('.scoring-list__controls select')
        await sort[1].select('name')
        const names = await compactPage.$$eval('.card__name-label', (nodes) =>
            nodes
                .filter((node) => node.closest('.game-card').getAttribute('aria-hidden') !== 'true')
                .map((node) => node.textContent.trim())
        )
        assert.deepEqual(
            names,
            [...names].sort((a, b) => a.localeCompare(b, 'fi'))
        )
        let releaseCompactResults
        const compactResults = new Promise((resolve) => {
            releaseCompactResults = resolve
        })
        await compactPage.setRequestInterception(true)
        compactPage.on('request', async (request) => {
            if (request.url().includes(`/data/prepopulated/games/${gameDate}.json`))
                await compactResults
            await request.continue()
        })
        await visit(compactPage, `/?date=${gameDate}`)
        await compactPage.waitForSelector('.skeleton-card--compact')
        assert.equal(
            await compactPage.$$eval(
                '.skeleton-card--compact',
                (nodes) => nodes.filter((node) => node.getBoundingClientRect().height > 0).length
            ),
            4
        )
        assert(
            await compactPage.$$eval('.skeleton-card--compact', (nodes) =>
                nodes.every((node) => node.getBoundingClientRect().height < 170)
            )
        )
        releaseCompactResults()
        await compactPage.waitForSelector('#scoringList[data-view-mode="compact"]')
        await compactPage.focus('.scoring-list__view button:first-child')
        await compactPage.keyboard.press('Enter')
        await compactPage.waitForSelector('#scoringList[data-view-mode="cards"]')
        await compactPage.reload({ waitUntil: 'domcontentloaded' })
        await compactPage.waitForSelector('#scoringList[data-view-mode="cards"]')
        await context.close()
    }
    console.log(
        'PASS compact rows: density, all players, details, stats, filters, sorting and saved preference'
    )

    const privateContext = await browser.createBrowserContext()
    const privatePage = await privateContext.newPage()
    await privatePage.evaluateOnNewDocument(() => {
        for (const method of ['getItem', 'setItem']) {
            const original = Storage.prototype[method]
            Storage.prototype[method] = function (key, ...args) {
                if (key === 'player-view-mode') throw new Error('Preference storage unavailable')
                return original.call(this, key, ...args)
            }
        }
    })
    await visit(privatePage, `/?date=${gameDate}`)
    await privatePage.waitForSelector('.scoring-list__view')
    await privatePage.click('.scoring-list__view button:nth-child(2)')
    await privatePage.waitForSelector('#scoringList[data-view-mode="compact"]')
    await privateContext.close()
    console.log('PASS compact view remains usable when preference storage is blocked')

    // Standings must retain official ordering and recover without hiding last-good rows.
    const page = await browser.newPage()
    await page.setViewport({ width: 1440, height: 960 })
    await visit(page, '/sarjataulukko/')
    await page.waitForSelector('.standings-table tbody tr')
    assert.equal(await page.$$eval('.standings-table tbody tr', (rows) => rows.length), 16)
    const atlantic = snapshot.standings
        .filter((team) => team.divisionAbbrev === 'A')
        .sort((a, b) => a.divisionSequence - b.divisionSequence)
    const rendered = await page.$$eval(
        '.standings-table:first-of-type tbody .team-abbrev',
        (nodes) => nodes.map((node) => node.textContent)
    )
    assert.deepEqual(
        rendered.slice(0, 8),
        atlantic.map((team) => team.teamAbbrev.default)
    )
    await page.$$eval('button', (buttons) =>
        buttons.find((button) => button.textContent === 'Lisätilastot')?.click()
    )
    assert.equal(await page.$eval('.standings-table thead tr', (row) => row.children.length), 15)
    await page.$$eval('button', (buttons) =>
        buttons.find((button) => button.textContent === 'Läntinen')?.click()
    )
    await page.waitForFunction(() =>
        document.querySelector('.table-heading')?.textContent.includes('Keskinen')
    )
    await page.setRequestInterception(true)
    let failStandingsRefresh = true
    page.on('request', (request) =>
        failStandingsRefresh && request.url().includes('/data/standings.json')
            ? request.respond({ status: 503, body: '{}' })
            : request.continue()
    )
    await page.$$eval('button', (buttons) =>
        buttons.find((button) => button.textContent === 'Päivitä')?.click()
    )
    await page.waitForFunction(() =>
        document.querySelector('[role="status"]')?.textContent.includes('Päivitys epäonnistui')
    )
    await page.waitForSelector('.ui-notice--recovery[role="status"]')
    assert.equal(await page.$$eval('.standings-table tbody tr', (rows) => rows.length), 16)
    if (screenshotDir)
        await page.screenshot({ path: join(screenshotDir, 'standings-recovery-1440.png') })
    failStandingsRefresh = false
    await page.focus('.ui-notice--recovery button')
    await page.keyboard.press('Enter')
    await page.waitForFunction(
        () =>
            !document
                .querySelector('.ui-notice--recovery')
                ?.textContent.includes('Päivitys epäonnistui')
    )
    assert.equal(await page.$$eval('.standings-table tbody tr', (rows) => rows.length), 16)
    await page.close()

    for (const width of [375, 320]) {
        const recoveryPage = await browser.newPage()
        await recoveryPage.setViewport({ width, height: 960 })
        let failRefresh = false
        await recoveryPage.setRequestInterception(true)
        recoveryPage.on('request', (request) => {
            if (!request.url().includes('/data/standings.json')) return request.continue()
            return request.respond(
                failRefresh
                    ? { status: 503, body: '{}' }
                    : {
                          status: 200,
                          contentType: 'application/json',
                          body: JSON.stringify({
                              ...snapshot,
                              fetchedAt: new Date().toISOString(),
                          }),
                      }
            )
        })
        await visit(recoveryPage, '/sarjataulukko/')
        await recoveryPage.waitForSelector('.standings-table tbody tr')
        failRefresh = true
        await recoveryPage.$$eval('.view-actions button', (buttons) =>
            buttons.find((button) => button.textContent === 'Päivitä')?.click()
        )
        await recoveryPage.waitForSelector('.ui-notice--recovery button')
        assert.equal(
            await recoveryPage.$$eval('.standings-table tbody tr', (rows) => rows.length),
            16
        )
        assert(
            await recoveryPage.evaluate(() => document.documentElement.scrollWidth <= innerWidth),
            'Recovery notice fits mobile'
        )
        if (screenshotDir)
            await recoveryPage.screenshot({
                path: join(screenshotDir, `standings-recovery-${width}.png`),
            })
        failRefresh = false
        await recoveryPage.focus('.ui-notice--recovery button')
        await recoveryPage.keyboard.press('Enter')
        await recoveryPage.waitForSelector('.ui-notice--recovery', { hidden: true })
        assert.equal(
            await recoveryPage.$$eval('.standings-table tbody tr', (rows) => rows.length),
            16
        )
        await recoveryPage.close()
    }
    for (const state of ['missing', 'stale']) {
        const statePage = await browser.newPage()
        let unavailable = state === 'missing'
        await statePage.setRequestInterception(true)
        statePage.on('request', (request) => {
            if (!request.url().includes('/data/standings.json')) return request.continue()
            return request.respond(
                unavailable
                    ? { status: 503, body: '{}' }
                    : {
                          status: 200,
                          contentType: 'application/json',
                          body: JSON.stringify({
                              ...snapshot,
                              fetchedAt: new Date(Date.now() - 4 * 3600000).toISOString(),
                          }),
                      }
            )
        })
        await visit(statePage, '/sarjataulukko/')
        await statePage.waitForFunction(
            (state) =>
                document.body.innerText.includes(
                    state === 'missing' ? 'Yritä uudelleen' : 'yli kolme tuntia'
                ),
            {},
            state
        )
        if (screenshotDir)
            await statePage.screenshot({ path: join(screenshotDir, `standings-${state}.png`) })
        if (state === 'missing') {
            unavailable = false
            await statePage.focus('.ui-state button')
            await statePage.keyboard.press('Enter')
            await statePage.waitForSelector('.standings-table tbody tr')
        }
        await statePage.close()
    }
    const loadingPage = await browser.newPage()
    await loadingPage.setRequestInterception(true)
    loadingPage.on('request', async (request) => {
        if (!request.url().includes('/data/standings.json')) return request.continue()
        await new Promise((resolve) => setTimeout(resolve, 2000))
        await request.respond({
            status: 200,
            contentType: 'application/json',
            body: JSON.stringify(snapshot),
        })
    })
    await visit(loadingPage, '/sarjataulukko/')
    assert.match(
        await loadingPage.$eval('.ui-state[role="status"]', (node) => node.textContent),
        /Ladataan virallista sarjataulukkoa/
    )
    await loadingPage.waitForSelector('.standings-table tbody tr')
    await loadingPage.close()
    console.log('PASS standings loading announcement and keyboard retry')
    console.log('PASS standings controls, official order, stale/missing data, last-good retention')
} catch (error) {
    failures.push(error.stack || error.message)
} finally {
    await browser.close()
}
if (failures.length) {
    console.error(failures.join('\n'))
    process.exitCode = 1
} else
    console.log(
        `PASS ${process.env.UI_STATES_ONLY ? 'interaction/state checks' : `all ${routes.length * 3} route/viewport combinations and interaction/state checks`}`
    )
