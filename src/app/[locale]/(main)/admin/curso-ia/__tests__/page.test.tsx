import { describe, it, expect, vi, beforeEach } from 'vitest'

const m = vi.hoisted(() => ({
  getUser: vi.fn(),
  listRegistrations: vi.fn(),
  notFound: vi.fn(() => { throw new Error('NEXT_NOT_FOUND') }),
}))
vi.mock('@/lib/supabase/server', () => ({ createClient: async () => ({ auth: { getUser: m.getUser } }) }))
vi.mock('@/lib/curso-ia/registrations', () => ({ listRegistrations: m.listRegistrations }))
vi.mock('next/navigation', () => ({ notFound: m.notFound }))
vi.mock('@/components/admin/CursoIaAdmin', () => ({ default: () => null }))

import AdminCursoIaPage from '../page'

describe('admin/curso-ia page', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubEnv('ADMIN_EMAILS', 'admin@x.co')
  })

  it('sin rol de admin → notFound y no lee inscripciones', async () => {
    m.getUser.mockResolvedValue({ data: { user: { email: 'otra@x.co' } } })
    await expect(AdminCursoIaPage()).rejects.toThrow('NEXT_NOT_FOUND')
    expect(m.listRegistrations).not.toHaveBeenCalled()
  })

  it('admin → pasa las filas y el cupo', async () => {
    m.getUser.mockResolvedValue({ data: { user: { email: 'admin@x.co' } } })
    m.listRegistrations.mockResolvedValue([{ name: 'Ana' }])
    const el = await AdminCursoIaPage()
    expect(el.props).toEqual({ rows: [{ name: 'Ana' }], capacity: 20 })
  })

  it('si Supabase falla → rows null (la vista muestra el error)', async () => {
    m.getUser.mockResolvedValue({ data: { user: { email: 'admin@x.co' } } })
    m.listRegistrations.mockRejectedValue(new Error('boom'))
    const el = await AdminCursoIaPage()
    expect(el.props.rows).toBeNull()
  })
})
