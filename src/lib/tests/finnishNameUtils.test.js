import { expect, it } from 'vitest'
import { correctFullName } from '../utils/finnishNameUtils.js'
it.each(['Matias Maccelli', 'Matias Mäccelli'])('uses the verified spelling for %s', (name) => {
    expect(correctFullName(name)).toBe('Matias Maccelli')
})
