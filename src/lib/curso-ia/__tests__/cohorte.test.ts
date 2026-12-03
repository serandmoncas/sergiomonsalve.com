import { describe, it, expect } from 'vitest'
import { COHORTE, isClosed } from '../cohorte'

describe('COHORTE', () => {
  it('has the four December sessions in order', () => {
    expect(COHORTE.startDate).toBe('2026-12-09')
    expect(COHORTE.sessions.map(s => s.topicKey)).toEqual(['s1', 's2', 's3', 's4'])
  })

  it('caps the cohort at 20 seats', () => {
    expect(COHORTE.capacity).toBe(20)
  })

  it('exposes the public WhatsApp contact in one place', () => {
    expect(COHORTE.whatsapp.url).toBe('https://wa.me/573128424438')
  })
})

describe('isClosed', () => {
  it('is still open at 18:59 in Colombia on 9 Dec', () => {
    expect(isClosed(new Date('2026-12-09T23:59:00Z'))).toBe(false)
  })

  it('closes at 19:00 in Colombia on 9 Dec (midnight UTC)', () => {
    expect(isClosed(new Date('2026-12-10T00:00:00Z'))).toBe(true)
  })
})
