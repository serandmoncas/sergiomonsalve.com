import { describe, it, expect } from 'vitest'
import { enlaceWhatsapp, listaWhatsapp, resumen } from '../admin'
import type { Registration } from '../registrations'

const reg = (name: string, status: Registration['status'], whatsapp = '+573001112233'): Registration => ({
  name, email: `${name.toLowerCase()}@mail.com`, whatsapp, device: 'computer', aiExperience: 'never',
  goal: 'g', project: '', status, newsletter: false, createdAt: '2026-12-01T00:00:00Z', emailSent: true
})

describe('resumen', () => {
  it('cuenta por estado y los cupos que quedan sobre 20', () => {
    expect(resumen([reg('Ana', 'confirmed'), reg('Bea', 'waitlist'), reg('Cai', 'cancelled')]))
      .toEqual({ confirmed: 1, waitlist: 1, cancelled: 1, left: 19 })
  })

  it('nunca da cupos negativos (confirmados con --force)', () => {
    const rows = Array.from({ length: 21 }, (_, i) => reg(`P${i}`, 'confirmed'))
    expect(resumen(rows).left).toBe(0)
  })
})

describe('listaWhatsapp', () => {
  it('solo confirmados, uno por línea', () => {
    expect(listaWhatsapp([reg('Ana', 'confirmed', '+573001112233'), reg('Bea', 'waitlist'), reg('Cai', 'confirmed', '+34600111222')]))
      .toBe('Ana: +573001112233\nCai: +34600111222')
  })
})

describe('enlaceWhatsapp', () => {
  it('deja solo los dígitos', () => {
    expect(enlaceWhatsapp('+57 300-111 2233')).toBe('https://wa.me/573001112233')
  })
})
