import { render, screen } from '@testing-library/react'
import Home from '@/pages/index'

describe('Home page', () => {
  it('renders the app heading', () => {
    render(<Home />)

    expect(
      screen.getByRole('heading', { level: 1, name: /family meal planner/i })
    ).toBeInTheDocument()
  })

  it('explains what the app is for', () => {
    render(<Home />)

    expect(screen.getByText(/plan meals for every day/i)).toBeInTheDocument()
  })
})
