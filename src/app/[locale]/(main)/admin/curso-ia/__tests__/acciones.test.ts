import { describe, it, expect, vi, beforeEach } from 'vitest'

const m = vi.hoisted(() => ({
  getUser: vi.fn(),
  promoteFromWaitlist: vi.fn(),
  cancelRegistration: vi.fn(),
  markEmailSent: vi.fn(),
  sendCourseEmail: vi.fn(),
  revalidatePath: vi.fn(),
}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: m.getUser } }) }))
vi.mock('@/lib/curso-ia/registrations', () => ({
  promoteFromWaitlist: m.promoteFromWaitlist,
  cancelRegistration: m.cancelRegistration,
  markEmailSent: m.markEmailSent,
}))
vi.mock('@/lib/resend', () => ({ sendCourseEmail: m.sendCourseEmail }))
vi.mock('next/cache', () => ({ revalidatePath: m.revalidatePath }))

import { cancelar, confirmar } from '../acciones'

const comoAdmin = () => m.getUser.mockResolvedValue({ data: { user: { email: 'admin@x.co' } } })

describe('acciones de /admin/curso-ia', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('ADMIN_EMAILS', 'admin@x.co')
  })

  it('sin sesión o sin rol de admin no toca nada', async () => {
    m.getUser.mockResolvedValue({ data: { user: { email: 'otra@x.co' } } })
    expect(await confirmar('ana@mail.com')).toEqual({ ok: false, mensaje: 'No autorizado.' })
    m.getUser.mockResolvedValue({ data: { user: null } })
    expect(await cancelar('ana@mail.com')).toEqual({ ok: false, mensaje: 'No autorizado.' })
    expect(m.promoteFromWaitlist).not.toHaveBeenCalled()
    expect(m.cancelRegistration).not.toHaveBeenCalled()
  })

  it('confirmar respeta el cupo (sin force), manda "Tienes cupo" y marca el correo', async () => {
    comoAdmin()
    m.promoteFromWaitlist.mockResolvedValue({ ok: true, name: 'Ana' })
    const r = await confirmar('ana@mail.com')
    expect(m.promoteFromWaitlist).toHaveBeenCalledWith('ana@mail.com')
    expect(m.sendCourseEmail).toHaveBeenCalledWith('ana@mail.com', expect.objectContaining({ subject: expect.any(String) }))
    expect(m.markEmailSent).toHaveBeenCalledWith('ana@mail.com')
    expect(r.ok).toBe(true)
    expect(m.revalidatePath).toHaveBeenCalled()
  })

  it('confirmar con el cupo lleno no envía correo', async () => {
    comoAdmin()
    m.promoteFromWaitlist.mockResolvedValue({ ok: false, reason: 'full', confirmed: 20 })
    const r = await confirmar('ana@mail.com')
    expect(r).toEqual({ ok: false, mensaje: 'Ya hay 20 confirmados. Cancela primero a quien se retiró.' })
    expect(m.sendCourseEmail).not.toHaveBeenCalled()
  })

  it('si el correo falla, queda confirmada y avisa que escriba por WhatsApp', async () => {
    comoAdmin()
    m.promoteFromWaitlist.mockResolvedValue({ ok: true, name: 'Ana' })
    m.sendCourseEmail.mockRejectedValue(new Error('resend'))
    const r = await confirmar('ana@mail.com')
    expect(r.ok).toBe(true)
    expect(r.mensaje).toContain('WhatsApp')
    expect(m.markEmailSent).not.toHaveBeenCalled()
  })

  it('cancelar libera el cupo', async () => {
    comoAdmin()
    m.cancelRegistration.mockResolvedValue(true)
    expect(await cancelar('ana@mail.com')).toEqual({ ok: true, mensaje: 'Inscripción cancelada: el cupo quedó libre.' })
  })
})
