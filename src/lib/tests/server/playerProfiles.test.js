import { expect, it } from 'vitest'
import { createProfileIndex } from '$lib/server/playerProfiles.js'

it('uses unique profile paths for namesakes and retains the original alias', () => {
    const roster = {
        1: { playerId: 1, name: 'Mikko Lehtonen' },
        2: { playerId: 2, name: 'Mikko Lehtonen' },
        3: { playerId: 3, name: 'Mikko Lehtonen' },
        4: { playerId: 4, name: 'Aleksander Barkov' },
    }
    const profiles = createProfileIndex(roster)
    expect(profiles.bySlug.size).toBe(4)
    for (const id of [1, 2, 3]) {
        const slug = profiles.slugFor({ playerId: id })
        expect(slug).toBe(`mikko-lehtonen-${id}`)
        expect(profiles.bySlug.get(slug).playerId).toBe(id)
    }
    expect(profiles.aliases.get('mikko-lehtonen')).toEqual(roster[1])
    expect(profiles.slugFor(roster[4])).toBe('aleksander-barkov')
})
