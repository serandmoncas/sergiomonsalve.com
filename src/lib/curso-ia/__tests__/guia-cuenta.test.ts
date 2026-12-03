import { describe, it, expect } from 'vitest'
import { GUIA_CUENTA, GUIA_CUENTA_URL } from '../guia-cuenta'

// Decisiones de Sergio del 3 dic 2026 sobre la guía de la cuenta.
describe('guía para crear la cuenta', () => {
  const all = JSON.stringify(GUIA_CUENTA)

  it('vive en /es/curso-ia/cuenta', () => {
    expect(GUIA_CUENTA_URL).toBe('https://sergiomonsalve.com/es/curso-ia/cuenta')
  })

  it('"Continuar con Google" es el camino principal, con salida para quien no tiene Gmail', () => {
    expect(GUIA_CUENTA.steps[1].title).toContain('Continuar con Google')
    expect(GUIA_CUENTA.steps[1].aside?.join(' ')).toContain('Continuar con correo')
  })

  it('quien no quiera dar el celular hace el curso con Gemini', () => {
    expect(GUIA_CUENTA.troubles.items.some(i => /No quieres dar tu número/.test(i) && /Gemini/.test(i))).toBe(true)
  })

  it('acepta a quien solo tiene celular, recomendando computador o tableta', () => {
    expect(GUIA_CUENTA.needs[0]).toMatch(/computador o tableta/)
    expect(GUIA_CUENTA.phoneOnly).toMatch(/Solo tienes celular/)
  })

  it('usa el WhatsApp actual y no fija hora de clase (horario flexible)', () => {
    expect(all).toContain('312 842 4438')
    expect(all).not.toContain('323 910 5762')
    expect(all).not.toMatch(/7:00|6:45/)
  })
})
