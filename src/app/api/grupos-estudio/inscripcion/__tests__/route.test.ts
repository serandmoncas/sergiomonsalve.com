import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { POST } from '../route'
import { RegistrationsUnavailable } from '@/lib/curso-ia/registrations'

const { inscribir, marcar, sendEmail, sendOwner, courseNewsletter, subscribe } = vi.hoisted(() => ({
  inscribir: vi.fn(),
  marcar: vi.fn(),
  sendEmail: vi.fn(),
  sendOwner: vi.fn(),
  courseNewsletter: vi.fn(),
  subscribe: vi.fn()
}))

vi.mock('@/lib/grupos-estudio/registrations', () => ({ inscribirEnGrupo: inscribir, marcarCorreoEnviado: marcar }))
vi.mock('@/lib/resend', () => ({
  sendCourseEmail: sendEmail,
  sendCourseOwnerNotice: sendOwner,
  subscribeNewsletterContact: subscribe
}))
vi.mock('@/lib/mapa/subscribers', () => ({ recordCourseNewsletter: courseNewsletter }))

const valid = {
  name: 'Ana',
  email: 'Ana@Mail.com',
  whatsapp: '300 111 2233',
  group: 'principiante',
  goal: 'Ordenar mis archivos',
  project: '',
  privacy: true,
  newsletter: false,
  website: ''
}
const req = (body: unknown) =>
  new Request('http://localhost/api/grupos-estudio/inscripcion', {
    method: 'POST',
    body: typeof body === 'string' ? body : JSON.stringify(body),
    headers: { 'Content-Type': 'application/json' }
  })

describe('POST /api/grupos-estudio/inscripcion', () => {
  beforeEach(() => {
    inscribir.mockReset().mockResolvedValue({ isNew: true, shouldEmail: true })
    marcar.mockReset().mockResolvedValue(undefined)
    sendEmail.mockReset().mockResolvedValue(undefined)
    sendOwner.mockReset().mockResolvedValue(undefined)
    courseNewsletter.mockReset().mockResolvedValue(undefined)
    subscribe.mockReset().mockResolvedValue(undefined)
    vi.spyOn(console, 'error').mockImplementation(() => {})
  })
  afterEach(() => vi.restoreAllMocks())

  it('registers, emails the person and notifies the owner', async () => {
    const res = await POST(req(valid))
    expect(res.status).toBe(200)
    expect(await res.json()).toEqual({ status: 'registered', emailFailed: false })
    expect(inscribir).toHaveBeenCalledWith(expect.objectContaining({ email: 'ana@mail.com', group: 'principiante' }))
    expect(sendEmail.mock.calls[0][1].subject).toContain('principiante')
    expect(marcar).toHaveBeenCalledWith('principiante', 'ana@mail.com')
    expect(sendOwner).toHaveBeenCalledOnce()
  })

  it('does not notify the owner again for a repeated signup', async () => {
    inscribir.mockResolvedValue({ isNew: false, shouldEmail: false })
    const res = await POST(req(valid))
    expect(res.status).toBe(200)
    expect(sendEmail).not.toHaveBeenCalled()
    expect(sendOwner).not.toHaveBeenCalled()
  })

  it('keeps the registration when the email fails', async () => {
    sendEmail.mockRejectedValue(new Error('down'))
    const res = await POST(req(valid))
    expect(await res.json()).toEqual({ status: 'registered', emailFailed: true })
    expect(marcar).not.toHaveBeenCalled()
  })

  it('silently accepts honeypot submissions without saving', async () => {
    const res = await POST(req({ ...valid, website: 'spam' }))
    expect(res.status).toBe(200)
    expect(inscribir).not.toHaveBeenCalled()
  })

  it('rejects an unknown group', async () => {
    const res = await POST(req({ ...valid, group: 'experto' }))
    expect(res.status).toBe(400)
    expect(await res.json()).toEqual({ error: 'invalid', field: 'group' })
  })

  it('returns 503 when the registrations table is missing', async () => {
    inscribir.mockRejectedValue(new RegistrationsUnavailable('missing'))
    const res = await POST(req(valid))
    expect(res.status).toBe(503)
  })

  it('subscribes to the newsletter only when asked', async () => {
    await POST(req({ ...valid, newsletter: true }))
    expect(courseNewsletter).toHaveBeenCalledWith('ana@mail.com', 'Ana')
    expect(subscribe).toHaveBeenCalledOnce()
  })
})
