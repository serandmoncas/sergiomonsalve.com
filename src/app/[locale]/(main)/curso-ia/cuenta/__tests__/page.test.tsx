import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'

vi.mock('@/i18n/navigation', () => ({
  Link: ({ href, children, ...rest }: { href: string; children: React.ReactNode }) => <a href={href} {...rest}>{children}</a>
}))

import GuiaCuentaPage, { metadata } from '../page'

describe('/es/curso-ia/cuenta', () => {
  it('no se indexa', () => {
    expect(metadata.robots).toEqual({ index: false, follow: false })
  })

  it('muestra los 8 pasos, el plan B y el WhatsApp', () => {
    render(<GuiaCuentaPage />)
    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('Crea tu cuenta gratuita de Claude')
    expect(screen.getAllByRole('listitem').length).toBeGreaterThanOrEqual(8)
    expect(screen.getByText('Plan B: Gemini')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /WhatsApp/ })).toHaveAttribute('href', expect.stringContaining('wa.me/573128424438'))
  })
})
