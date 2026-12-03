import { describe, it, expect } from 'vitest'
import { cohorteDe, enlaceInscripcion, esNivel, GRUPOS, whatsappGrupo } from '../grupos'
import { inscripcionGrupoSchema } from '../schema'

const VALID = {
  name: 'Ana',
  email: 'Ana@Mail.com',
  whatsapp: '300 111 2233',
  group: 'intermedio',
  goal: 'Automatizar mis reportes',
  privacy: true
}

describe('grupos de estudio', () => {
  it('has the three levels in order', () => {
    expect(GRUPOS.map(g => g.nivel)).toEqual(['principiante', 'intermedio', 'avanzado'])
  })

  it('builds a signup link that preselects the group', () => {
    expect(enlaceInscripcion('avanzado')).toBe('/es/grupos-estudio?grupo=avanzado#inscripcion')
  })

  it('uses one cohort per level', () => {
    expect(cohorteDe('principiante')).toBe('grupos-estudio-principiante')
  })

  it('prefills the WhatsApp message with the group', () => {
    const url = whatsappGrupo('principiante')
    expect(url.startsWith('https://wa.me/573128424438?text=')).toBe(true)
    expect(decodeURIComponent(url.split('text=')[1])).toContain('grupo de estudio principiante')
  })

  it.each([['avanzado', true], ['experto', false], [undefined, false]])('esNivel(%s) is %s', (value, expected) => {
    expect(esNivel(value)).toBe(expected)
  })
})

describe('inscripcionGrupoSchema', () => {
  it('normalizes email and WhatsApp', () => {
    const parsed = inscripcionGrupoSchema.parse(VALID)
    expect(parsed.email).toBe('ana@mail.com')
    expect(parsed.whatsapp).toBe('+573001112233')
    expect(parsed.project).toBe('')
  })

  it('rejects an unknown group', () => {
    expect(inscripcionGrupoSchema.safeParse({ ...VALID, group: 'experto' }).success).toBe(false)
  })

  it('requires privacy consent', () => {
    expect(inscripcionGrupoSchema.safeParse({ ...VALID, privacy: false }).success).toBe(false)
  })

  it('rejects links in free text', () => {
    expect(inscripcionGrupoSchema.safeParse({ ...VALID, goal: 'mira https://evil.shop' }).success).toBe(false)
  })
})

describe('bienvenidaGrupo', () => {
  it('uses the study groups WhatsApp, not the site-wide one', async () => {
    const { bienvenidaGrupo } = await import('../email-copy')
    const msg = bienvenidaGrupo({ name: 'Ana', group: 'avanzado' })
    expect(msg.text).toContain('+57 312 842 4438')
    expect(msg.text).not.toContain('323 910 5762')
  })
})
