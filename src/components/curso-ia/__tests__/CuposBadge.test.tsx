import { describe, it, expect, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import CuposBadge from '../CuposBadge'

vi.mock('next-intl', () => ({
  useTranslations: () => (key: string, values?: Record<string, unknown>) =>
    values ? `${key}:${JSON.stringify(values)}` : key
}))

describe('CuposBadge', () => {
  it('does not show how many seats are left while there are seats', () => {
    const { container } = render(<CuposBadge confirmed={7} capacity={20} closed={false} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('does not show a count even when few seats are left', () => {
    const { container } = render(<CuposBadge confirmed={18} capacity={20} closed={false} />)
    expect(container).toBeEmptyDOMElement()
  })

  it('says the seats are full at capacity', () => {
    render(<CuposBadge confirmed={20} capacity={20} closed={false} />)
    expect(screen.getByText('cuposFull')).toBeInTheDocument()
  })

  it('says registrations are closed after the start', () => {
    render(<CuposBadge confirmed={5} capacity={20} closed />)
    expect(screen.getByText('cuposClosed')).toBeInTheDocument()
  })

  it('renders nothing when the count is unknown', () => {
    const { container } = render(<CuposBadge confirmed={null} capacity={20} closed={false} />)
    expect(container).toBeEmptyDOMElement()
  })
})
