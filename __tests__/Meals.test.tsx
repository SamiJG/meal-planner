import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Meals from '@/components/Meals'

const fetchMock = jest.fn()

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }
}

const members = [
  { id: 'm1', name: 'Sami' },
  { id: 'm2', name: 'Alex' },
]

/** Answers each endpoint the page uses; `post` is the reply to adding a meal. */
function mockApi({
  members: memberList = [],
  meals = [],
  post = jsonResponse({ error: 'Internal server error' }, 500),
}: {
  members?: unknown[]
  meals?: unknown[]
  post?: ReturnType<typeof jsonResponse>
} = {}) {
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    if (url === '/api/members') return jsonResponse(memberList)
    if (url === '/api/meals' && init?.method === 'POST') return post
    if (url === '/api/meals') return jsonResponse(meals)
    throw new Error(`Unexpected request to ${url}`)
  })
}

beforeEach(() => {
  fetchMock.mockReset()
  global.fetch = fetchMock
})

describe('Meals', () => {
  it('shows a checkbox for each family member, unticked', async () => {
    mockApi({ members })
    render(<Meals />)

    expect(await screen.findByRole('checkbox', { name: 'Sami' })).not.toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Alex' })).not.toBeChecked()
  })

  it('points to the Family page when there are no family members', async () => {
    mockApi({ members: [] })
    render(<Meals />)

    expect(await screen.findByText(/no family members yet/i)).toBeInTheDocument()
    expect(
      screen.getByRole('link', { name: /add some on the family page/i })
    ).toHaveAttribute('href', '/family')
  })

  it('lists existing meals and who likes them', async () => {
    mockApi({
      members,
      meals: [
        { id: '1', title: 'Tacos', likedBy: ['m1', 'm2'] },
        { id: '2', title: 'Soup', likedBy: [] },
      ],
    })
    render(<Meals />)

    expect(await screen.findByText('Tacos')).toBeInTheDocument()
    expect(screen.getByText('Liked by Sami, Alex')).toBeInTheDocument()
    expect(screen.getByText('Soup')).toBeInTheDocument()
    expect(screen.getByText(/nobody has been marked/i)).toBeInTheDocument()
  })

  it('skips likes from family members who have since been removed', async () => {
    mockApi({
      members,
      meals: [{ id: '1', title: 'Tacos', likedBy: ['gone', 'm1'] }],
    })
    render(<Meals />)

    expect(await screen.findByText('Liked by Sami')).toBeInTheDocument()
  })

  it('shows a message when there are no meals yet', async () => {
    mockApi({ members })
    render(<Meals />)

    expect(await screen.findByText(/no meals yet/i)).toBeInTheDocument()
  })

  it('shows an error when the page cannot be loaded', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url === '/api/members'
        ? jsonResponse([])
        : jsonResponse({ error: 'Internal server error' }, 500)
    )
    render(<Meals />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Internal server error'
    )
  })

  it('adds a meal with the members who like it, then resets the form', async () => {
    const user = userEvent.setup()
    mockApi({
      members,
      post: jsonResponse({ id: '9', title: 'Tacos', likedBy: ['m1'] }, 201),
    })
    render(<Meals />)
    await user.click(await screen.findByRole('checkbox', { name: 'Sami' }))

    await user.type(screen.getByLabelText('Meal title'), 'Tacos')
    await user.click(screen.getByRole('button', { name: 'Add meal' }))

    expect(await screen.findByText('Tacos')).toBeInTheDocument()
    expect(screen.getByText('Liked by Sami')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/meals',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ title: 'Tacos', likedBy: ['m1'] }),
      })
    )
    expect(screen.getByLabelText('Meal title')).toHaveValue('')
    expect(screen.getByRole('checkbox', { name: 'Sami' })).not.toBeChecked()
  })

  it('adds a meal that nobody has been ticked for', async () => {
    const user = userEvent.setup()
    mockApi({
      members,
      post: jsonResponse({ id: '9', title: 'Soup', likedBy: [] }, 201),
    })
    render(<Meals />)
    await screen.findByRole('checkbox', { name: 'Sami' })

    await user.type(screen.getByLabelText('Meal title'), 'Soup')
    await user.click(screen.getByRole('button', { name: 'Add meal' }))

    expect(await screen.findByText('Soup')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/meals',
      expect.objectContaining({
        body: JSON.stringify({ title: 'Soup', likedBy: [] }),
      })
    )
  })

  it('lets you untick a member', async () => {
    const user = userEvent.setup()
    mockApi({
      members,
      post: jsonResponse({ id: '9', title: 'Soup', likedBy: ['m2'] }, 201),
    })
    render(<Meals />)
    const sami = await screen.findByRole('checkbox', { name: 'Sami' })

    await user.click(sami)
    await user.click(screen.getByRole('checkbox', { name: 'Alex' }))
    await user.click(sami)
    expect(sami).not.toBeChecked()

    await user.type(screen.getByLabelText('Meal title'), 'Soup')
    await user.click(screen.getByRole('button', { name: 'Add meal' }))

    await screen.findByText('Soup')
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/meals',
      expect.objectContaining({
        body: JSON.stringify({ title: 'Soup', likedBy: ['m2'] }),
      })
    )
  })

  it('disables the add button until a title is entered', async () => {
    const user = userEvent.setup()
    mockApi({ members })
    render(<Meals />)
    await screen.findByRole('checkbox', { name: 'Sami' })

    const button = screen.getByRole('button', { name: 'Add meal' })
    expect(button).toBeDisabled()

    await user.type(screen.getByLabelText('Meal title'), '   ')
    expect(button).toBeDisabled()

    await user.type(screen.getByLabelText('Meal title'), 'Tacos')
    expect(button).toBeEnabled()
  })

  it('keeps the form as it was and shows the error when adding fails', async () => {
    const user = userEvent.setup()
    mockApi({
      members,
      post: jsonResponse({ error: 'Internal server error' }, 500),
    })
    render(<Meals />)
    await user.click(await screen.findByRole('checkbox', { name: 'Sami' }))

    await user.type(screen.getByLabelText('Meal title'), 'Tacos')
    await user.click(screen.getByRole('button', { name: 'Add meal' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Internal server error'
    )
    expect(screen.getByLabelText('Meal title')).toHaveValue('Tacos')
    expect(screen.getByRole('checkbox', { name: 'Sami' })).toBeChecked()
    expect(screen.getByText(/no meals yet/i)).toBeInTheDocument()
  })
})
