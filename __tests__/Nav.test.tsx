import { render, screen } from '@testing-library/react'
import Nav from '@/components/Nav'

describe('Nav', () => {
  it('links to the family and meals pages', () => {
    render(<Nav current="family" />)

    expect(screen.getByRole('link', { name: 'Family' })).toHaveAttribute('href', '/')
    expect(screen.getByRole('link', { name: 'Meals' })).toHaveAttribute(
      'href',
      '/meals'
    )
  })

  it('marks the current page', () => {
    render(<Nav current="meals" />)

    expect(screen.getByRole('link', { name: 'Meals' })).toHaveAttribute(
      'aria-current',
      'page'
    )
    expect(screen.getByRole('link', { name: 'Family' })).not.toHaveAttribute(
      'aria-current'
    )
  })
})
