import { render, screen } from '@testing-library/react'
import Home from '@/pages/index'

beforeEach(() => {
  // The page loads family members on mount
  global.fetch = jest.fn().mockResolvedValue({
    ok: true,
    json: async () => [],
  })
})

describe('Home page', () => {
  it('renders the app heading', async () => {
    render(<Home />)

    expect(
      screen.getByRole('heading', { level: 1, name: /family meal planner/i })
    ).toBeInTheDocument()
    await screen.findByText(/no family members yet/i)
  })

  it('explains what the app is for', async () => {
    render(<Home />)

    expect(screen.getByText(/plan meals for every day/i)).toBeInTheDocument()
    await screen.findByText(/no family members yet/i)
  })

  it('includes the family members section', async () => {
    render(<Home />)

    expect(
      screen.getByRole('heading', { level: 2, name: /family members/i })
    ).toBeInTheDocument()
    await screen.findByText(/no family members yet/i)
  })

  it('links to the meals page', async () => {
    render(<Home />)

    expect(screen.getByRole('link', { name: 'Meals' })).toHaveAttribute(
      'href',
      '/meals'
    )
    await screen.findByText(/no family members yet/i)
  })
})
