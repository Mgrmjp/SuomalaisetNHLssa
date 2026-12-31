import { describe, expect, it } from 'vitest'
import { createFormTracker } from '$lib/server/playerForm'

function day(n: number, points: number, phase = '202602') {
    const gameId = Number(phase) * 10000 + n
    return {
        date: `2026-10-${String(n).padStart(2, '0')}`,
        games: [{ gameId, gameState: 'OFF', gameType: Number(phase.slice(-2)) }],
        players: [
            {
                playerId: 1,
                game_id: gameId,
                name: 'Finn',
                team: 'CAR',
                position: 'C',
                time_on_ice: '18:00',
                points,
                goals: 0,
            },
        ],
    }
}

describe('daily skater form', () => {
    it('uses the last five and ten appearances without changing earlier rankings', () => {
        const track = createFormTracker(new Map([['1', 'finn']]))
        const first = track(day(1, 4))
        for (let i = 2; i <= 10; i++) track(day(i, 1))
        const today = track(day(11, 2))
        expect(first.five[0]).toMatchObject({ points: 4, games: 1, slug: 'finn' })
        expect(first.streaks).toEqual([])
        expect(today.five[0]).toMatchObject({ points: 6, games: 5 })
        expect(today.ten[0]).toMatchObject({ points: 11, games: 10 })
        expect(today.streaks[0]).toMatchObject({ points: 15, games: 11 })
    })
    it('ignores scratches, goalies, repeated records and live games, then ends on a scoreless appearance', () => {
        const track = createFormTracker(new Map())
        const start = day(1, 2)
        const player = start.players[0]
        if (!player) throw new Error('Missing fixture')
        start.players.push(player, { ...player, playerId: 2, position: 'G', points: 10 })
        expect(track(start).five).toHaveLength(1)
        const missed = day(2, 0)
        missed.players = missed.players.map((p) => ({ ...p, time_on_ice: '00:00' }))
        track(missed)
        const live = day(3, 0)
        live.games = live.games.map((g) => ({ ...g, gameState: 'LIVE' }))
        expect(track(live).through).toBe(start.date)
        const traded = day(4, 1)
        traded.players = traded.players.map((p) => ({ ...p, team: 'FLA' }))
        expect(track(traded).streaks[0]).toMatchObject({ games: 2, points: 3, team: 'FLA' })
        expect(track(day(5, 0)).streaks).toEqual([])
    })
    it('resets both lists for playoffs and new seasons', () => {
        const track = createFormTracker(new Map())
        track(day(1, 1))
        track(day(2, 1))
        expect(track(day(3, 1, '202603')).streaks).toEqual([])
        expect(track(day(4, 1, '202702')).ten[0]?.games).toBe(1)
    })
    it('breaks ties on goals and shows the five leaders', () => {
        const track = createFormTracker(new Map())
        const snapshot = day(1, 1)
        const player = snapshot.players[0]
        if (!player) throw new Error('Missing fixture')
        snapshot.players = Array.from({ length: 6 }, (_, i) => ({
            ...player,
            playerId: i,
            name: `Finn ${i}`,
            goals: i === 5 ? 1 : 0,
        }))
        const { five } = track(snapshot)
        expect(five.map((row) => row.id)).toEqual(['5', '0', '1', '2', '3'])
    })
})
