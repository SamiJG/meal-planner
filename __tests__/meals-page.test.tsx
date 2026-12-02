import { render, screen } from '@testing-library/react'
import MealsPage from '@/pages/meals'

beforeEach(() => {
  // The page loads family members and meals on mount
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => [],
  })
})

describe('Meals page', () => {
  it('renders the heading, navigation and add form', async () => {
    render(<MealsPage />)

    expect(
      screen.getByRole('heading', { level: 1, name: 'Meals' })
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Family' })).toHaveAttribute(
      'href',
      '/family'
    )
    expect(screen.getByRole('link', { name: 'Calendar' })).toHaveAttribute(
      'href',
      '/calendar'
    )
    expect(screen.getByRole('link', { name: 'This week' })).toHaveAttribute('href', '/')
    expect(screen.getByLabelText('Meal title')).toBeInTheDocument()
    await screen.findByText(/no meals yet/i)
  })
})
