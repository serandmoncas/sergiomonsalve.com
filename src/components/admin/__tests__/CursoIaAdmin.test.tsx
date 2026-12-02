import { describe, it, expect, vi, beforeEach } from 'vitest'
import { render, screen, fireEvent, waitFor } from '@testing-library/react'
import type { Registration } from '@/lib/curso-ia/registrations'

const m = vi.hoisted(() => ({ confirmar: vi.fn(), cancelar: vi.fn() }))
vi.mock('@/app/[locale]/(main)/admin/curso-ia/acciones', () => ({ confirmar: m.confirmar, cancelar: m.cancelar }))

import CursoIaAdmin from '../CursoIaAdmin'

const reg = (name: string, status: Registration['status'], extra: Partial<Registration> = {}): Registration => ({
  name, email: `${name.toLowerCase()}@mail.com`, whatsapp: '+573001112233', device: 'computer', aiExperience: 'never',
  goal: `meta de ${name}`, project: '', status, newsletter: false, createdAt: '2026-12-01T00:00:00Z', emailSent: true, ...extra
})

describe('CursoIaAdmin', () => {
  beforeEach(() => vi.clearAllMocks())

  it('muestra el resumen y agrupa por estado', () => {
    render(<CursoIaAdmin capacity={20} rows={[reg('Ana', 'confirmed'), reg('Bea', 'waitlist'), reg('Cai', 'cancelled')]} />)
    expect(screen.getByText('1 de 20 confirmados · quedan 19 · 1 en espera · 1 cancelados')).toBeTruthy()
    expect(screen.getByText('Confirmados (1)')).toBeTruthy()
    expect(screen.getByText('Lista de espera (1)')).toBeTruthy()
    expect(screen.getAllByText('Confirmar y enviar correo')).toHaveLength(1)
    // Cancelados no tienen botones
    expect(screen.getAllByText('Cancelar inscripción')).toHaveLength(2)
  })

  it('avisa cuando el correo de alguien no salió', () => {
    render(<CursoIaAdmin capacity={20} rows={[reg('Ana', 'confirmed', { emailSent: false })]} />)
    expect(screen.getByText('· correo no enviado')).toBeTruthy()
  })

  it('cancelar pide confirmación antes de llamar a la acción', async () => {
    m.cancelar.mockResolvedValue({ ok: true, mensaje: 'Inscripción cancelada: el cupo quedó libre.' })
    render(<CursoIaAdmin capacity={20} rows={[reg('Ana', 'confirmed')]} />)
    fireEvent.click(screen.getByText('Cancelar inscripción'))
    expect(m.cancelar).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Sí, cancelar'))
    await waitFor(() => expect(m.cancelar).toHaveBeenCalledWith('ana@mail.com'))
    expect(await screen.findByRole('status')).toHaveProperty('textContent', 'Inscripción cancelada: el cupo quedó libre.')
  })

  it('si no se pudo leer la tabla, lo dice', () => {
    render(<CursoIaAdmin capacity={20} rows={null} />)
    expect(screen.getByText(/No se pudo leer la tabla/)).toBeTruthy()
  })
})
