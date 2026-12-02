import { render, screen } from '@testing-library/react'
import CalendarPage from '@/pages/calendar'

beforeEach(() => {
  global.fetch = jest.fn().mockResolvedValue({ ok: true, json: async () => [] })
})

describe('Calendar page', () => {
  it('shows the month calendar under the nav', async () => {
    render(<CalendarPage />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Calendar' })
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('heading', { level: 2, name: /^[A-Z][a-z]+ \d{4}$/ })
    ).toBeInTheDocument()
    expect(screen.getAllByRole('columnheader')).toHaveLength(7)
    expect(screen.getByRole('link', { name: 'Calendar' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(screen.getByRole('link', { name: 'This week' })).toHaveAttribute('href', '/')
  })
})
