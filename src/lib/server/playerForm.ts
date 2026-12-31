import { dailyPlayerPoints, didParticipate } from '$lib/utils/dailyPlayers.js'
import { isCompletedGame } from '$lib/utils/gameStateHelpers.mjs'
import { isGoalie } from '$lib/utils/positionHelpers.js'
import { correctFullName } from '$lib/utils/finnishNameUtils.js'

type Id = string | number
type Snapshot = {
    date: string
    games: { gameId: Id; gameState: string; gameType?: number }[]
    players: {
        playerId: Id
        game_id: Id
        name: string | { default: string }
        team: string
        goals?: number
        points?: number
        assists?: number
        position?: string
        time_on_ice?: string
    }[]
}
type Player = { id: string; name: string; team: string; slug: string; lastPlayed: string }
type Score = { points: number; goals: number }
export type FormRow = Player & Score & { games: number }
export type PlayerForm = {
    date: string
    through: string
    five: FormRow[]
    ten: FormRow[]
    streaks: FormRow[]
}

function rank(a: FormRow, b: FormRow) {
    return (
        b.points - a.points ||
        b.goals - a.goals ||
        a.name.localeCompare(b.name, 'fi') ||
        a.id.localeCompare(b.id)
    )
}

// Feed snapshots in calendar order. Copy the totals for each date so later games
// cannot change the rankings seen when browsing an older date.
export function createFormTracker(slugs: Map<string, string>) {
    const history = new Map<
        string,
        { player: Player; recent: Score[]; streak: Score & { games: number } }
    >()
    const seen = new Set<string>()
    let phase = ''
    let through = ''

    function leaders(window: number) {
        const rows: FormRow[] = []
        for (const { player, recent } of history.values()) {
            const games = recent.slice(-window)
            const points = games.reduce((sum, g) => sum + g.points, 0)
            if (points)
                rows.push({
                    ...player,
                    points,
                    goals: games.reduce((sum, g) => sum + g.goals, 0),
                    games: games.length,
                })
        }
        return rows.sort(rank).slice(0, 5)
    }

    return ({ date, games, players }: Snapshot): PlayerForm => {
        const byId = new Map(games.map((game) => [String(game.gameId), game]))
        const gameData = { findGameById: (id: Id) => byId.get(String(id)) }
        // NHL IDs start with the season year followed by the competition type.
        const first = games.find((g) => [1, 2, 3].includes(Number(g.gameType)))
        if (first && phase !== String(first.gameId).slice(0, 6)) {
            phase = String(first.gameId).slice(0, 6)
            history.clear()
            through = ''
        }
        for (const p of players) {
            const game = gameData.findGameById(p.game_id)
            if (
                !game ||
                !phase ||
                !String(game.gameId).startsWith(phase) ||
                !isCompletedGame(game.gameState) ||
                isGoalie(p) ||
                !didParticipate(p, gameData)
            )
                continue
            const id = String(p.playerId)
            const key = `${game.gameId}-${id}`
            if (seen.has(key)) continue
            seen.add(key)
            through = date
            const player = {
                id,
                name: correctFullName(typeof p.name === 'string' ? p.name : p.name.default),
                team: p.team,
                slug: slugs.get(id) || '',
                lastPlayed: date,
            }
            const previous = history.get(id)
            const recent = previous?.recent ?? []
            const score = { points: dailyPlayerPoints(p), goals: Number(p.goals) || 0 }
            recent.push(score)
            if (recent.length > 10) recent.shift()
            const streak = previous?.streak ?? { games: 0, points: 0, goals: 0 }
            history.set(id, {
                player,
                recent,
                streak:
                    score.points > 0
                        ? {
                              games: streak.games + 1,
                              points: streak.points + score.points,
                              goals: streak.goals + score.goals,
                          }
                        : { games: 0, points: 0, goals: 0 },
            })
        }
        const streaks = [...history.values()]
            .filter((row) => row.streak.games >= 2)
            .map(({ player, streak }) => ({ ...player, ...streak }))
            .sort((a, b) => b.games - a.games || rank(a, b))
        return { date, through, five: leaders(5), ten: leaders(10), streaks }
    }
}
