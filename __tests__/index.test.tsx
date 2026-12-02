import { render, screen } from '@testing-library/react'
import Home from '@/pages/index'

beforeEach(() => {
  // The week loads meals, family members and the plan on mount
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
    await screen.findByRole('heading', { level: 2 })
  })

  it('has no tagline under the heading', async () => {
    render(<Home />)

    expect(screen.queryByText(/plan meals for every day/i)).not.toBeInTheDocument()
    await screen.findByRole('heading', { level: 2 })
  })

  it('shows this week, Monday to Sunday', async () => {
    render(<Home />)

    expect(
      await screen.findByRole('heading', { level: 2, name: 'This week' })
    ).toBeInTheDocument()
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent?.split(/\d/)[0])
    ).toEqual(['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'])
  })

  it('has links to the family and meals pages at the top', async () => {
    render(<Home />)

    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(nav).toContainElement(screen.getByRole('link', { name: 'Family' }))
    expect(screen.getByRole('link', { name: 'Family' })).toHaveAttribute(
      'href',
      '/family'
    )
    expect(screen.getByRole('link', { name: 'Meals' })).toHaveAttribute(
      'href',
      '/meals'
    )
    expect(screen.getByRole('link', { name: 'Calendar' })).toHaveAttribute(
      'href',
      '/calendar'
    )
    expect(screen.getByRole('link', { name: 'This week' })).toHaveAttribute(
      'aria-current',
      'page'
    )

    // The nav comes before the page heading
    const heading = screen.getByRole('heading', { level: 1 })
    expect(
      nav.compareDocumentPosition(heading) & Node.DOCUMENT_POSITION_FOLLOWING
    ).toBeTruthy()
    await screen.findByRole('heading', { level: 2 })
  })
})
