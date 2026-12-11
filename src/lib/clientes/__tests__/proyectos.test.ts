import { describe, it, expect } from 'vitest'
import { resolverPortal } from '../proyectos'

// Fixtures inventados: ningún nombre real de personas en este repo.
describe('resolverPortal', () => {
  it('proyecto fijo lee portal/portal.yml de su repo', () => {
    expect(resolverPortal('agrotek')).toEqual({ repo: 'serandmoncas/agrotek', portalYml: 'portal/portal.yml' })
  })

  it('ruta-<persona> lee personas/<persona>/portal.yml de ruta-ia', () => {
    expect(resolverPortal('ruta-ana-1')).toEqual({ repo: 'serandmoncas/ruta-ia', portalYml: 'personas/ana-1/portal.yml' })
  })

  it.each(['ruta-', 'ruta-Ana', 'ruta-josé', 'ruta-../x', 'ruta-a/b', 'ruta-a.b', 'nada', '__proto__', 'constructor', 'toString'])(
    'rechaza %s',
    s => expect(resolverPortal(s)).toBeNull(),
  )
})
