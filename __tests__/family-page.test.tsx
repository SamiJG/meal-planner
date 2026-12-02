import { render, screen } from '@testing-library/react'
import FamilyPage from '@/pages/family'

beforeEach(() => {
  // The page loads family members on mount
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => [],
  })
})

describe('Family page', () => {
  it('renders the heading and the family members section', async () => {
    render(<FamilyPage />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Family' })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { level: 2, name: /family members/i })
    ).toBeInTheDocument()
    await screen.findByText(/no family members yet/i)
  })

  it('links back to this week, the calendar and across to meals', async () => {
    render(<FamilyPage />)

    expect(screen.getByRole('link', { name: 'Calendar' })).toHaveAttribute(
      'href',
      '/calendar'
    )
    expect(screen.getByRole('link', { name: 'This week' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Meals' })).toHaveAttribute(
      'href',
      '/meals'
    )
    expect(screen.getByRole('link', { name: 'Family' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    await screen.findByText(/no family members yet/i)
  })
})
