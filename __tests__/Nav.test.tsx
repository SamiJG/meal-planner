import { render, screen } from '@testing-library/react'
import Nav from '@/components/Nav'

describe('Nav', () => {
  it('links to this week, the calendar, family and meals pages', () => {
    render(<Nav current="week" />)

    expect(screen.getByRole('link', { name: 'This week' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Calendar' })).toHaveAttribute(
      'href',
      '/calendar'
    )
    expect(screen.getByRole('link', { name: 'Family' })).toHaveAttribute(
      'href',
      '/family'
    )
    expect(screen.getByRole('link', { name: 'Meals' })).toHaveAttribute(
      'href',
      '/meals'
    )
  })

  it.each([
    ['week', 'This week'],
    ['calendar', 'Calendar'],
    ['family', 'Family'],
    ['meals', 'Meals'],
  ] as const)('marks only the %s link as the current page', (current, label) => {
    render(<Nav current={current} />)

    const marked = screen
      .getAllByRole('link')
      .filter((link) => link.getAttribute('aria-current') === 'page')

    expect(marked.map((link) => link.textContent)).toEqual([label])
  })
})
