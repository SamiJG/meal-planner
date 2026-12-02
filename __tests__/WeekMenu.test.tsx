import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import WeekMenu from '@/components/WeekMenu'

const fetchMock = jest.fn()

// Wednesday 2 December 2026, so the week is 30 November to 6 December
const TODAY = new Date(2026, 11, 2)
const DEC_2 = 'Wednesday 2 December 2026'
const DEC_3 = 'Thursday 3 December 2026'

function jsonResponse(body: unknown, status = 200) {
  return { ok: status >= 200 && status < 300, status, json: async () => body }
}
const serverError = () => jsonResponse({ error: 'Internal server error' }, 500)

const members = [{ id: 'm1', name: 'Sami' }]
const tacos = { id: '1', title: 'Tacos', likedBy: ['m1'], ingredients: ['Tortillas', 'Beef'] }
const soup = { id: '2', title: 'Soup', likedBy: [], ingredients: [] }

function mockApi({
  meals = [tacos, soup],
  plan = [],
  planPost = serverError(),
  planDelete = jsonResponse(null, 204),
}: {
  meals?: unknown[]
  plan?: unknown[]
  planPost?: ReturnType<typeof jsonResponse>
  planDelete?: ReturnType<typeof jsonResponse>
} = {}) {
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url === '/api/members') return jsonResponse(members)
    if (url === '/api/meals') return jsonResponse(meals)
    if (url.startsWith('/api/plan?')) return jsonResponse(plan)
    if (url === '/api/plan' && method === 'POST') return planPost
    if (url.startsWith('/api/plan/') && method === 'DELETE') return planDelete
    throw new Error(`Unexpected request: ${method} ${url}`)
  })
}

async function renderMenu() {
  render(<WeekMenu initialDate={TODAY} />)
  await screen.findByRole('heading', { level: 3, name: /^Monday/ })
}

const editButton = (label: string) => screen.getByRole('button', { name: `Edit ${label}` })

beforeEach(() => {
  fetchMock.mockReset()
  global.fetch = fetchMock
})

describe('WeekMenu', () => {
  it('shows the week with its dates, Monday to Sunday', async () => {
    mockApi()
    await renderMenu()

    expect(screen.getByText('30 November to 6 December 2026')).toBeInTheDocument()
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    ).toEqual([
      'Monday30 November', 'Tuesday1 December', 'Wednesday2 December',
      'Thursday3 December', 'Friday4 December', 'Saturday5 December', 'Sunday6 December',
    ])
  })

  it('loads only this week from the plan', async () => {
    mockApi()
    await renderMenu()

    expect(fetchMock).toHaveBeenCalledWith('/api/plan?from=2026-11-30&to=2026-12-06')
  })

  it('marks today', async () => {
    mockApi()
    await renderMenu()

    expect(screen.getByText('2 December')).toHaveAttribute('aria-current', 'date')
    expect(screen.getByText('3 December')).not.toHaveAttribute('aria-current')
  })

  it('lists planned meals under their day, with ingredients, and no editing controls', async () => {
    mockApi({
      plan: [
        { id: 'e1', date: '2026-12-02', mealId: '1' },
        { id: 'e2', date: '2026-12-02', mealId: '2' },
        { id: 'e3', date: '2026-12-04', mealId: '2' },
      ],
    })
    await renderMenu()

    expect(await screen.findAllByText('Soup')).toHaveLength(2)
    expect(screen.getByText('Tacos')).toBeInTheDocument()
    expect(screen.getByText('Tortillas · Beef')).toBeInTheDocument()
    expect(screen.getAllByText('Nothing planned')).toHaveLength(5)
    expect(screen.queryByRole('button', { name: /^Remove / })).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /^Add a meal for/ })).not.toBeInTheDocument()
  })

  it('has an Edit button on every day', async () => {
    mockApi()
    await renderMenu()

    expect(screen.getAllByRole('button', { name: /^Edit / })).toHaveLength(7)
  })

  it('shows an error when the week cannot be loaded', async () => {
    fetchMock.mockImplementation(async () => serverError())
    render(<WeekMenu initialDate={TODAY} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
  })
})

describe('WeekMenu editing a day', () => {
  it('opens the add panel for that day, then closes with Done', async () => {
    mockApi()
    await renderMenu()
    const user = userEvent.setup()

    await user.click(editButton(DEC_3))

    expect(screen.getByRole('heading', { name: `Add a meal for ${DEC_3}` })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: `Edit ${DEC_3}` }))
    expect(screen.queryByRole('heading', { name: /^Add a meal for/ })).not.toBeInTheDocument()
  })

  it('only edits one day at a time', async () => {
    mockApi()
    await renderMenu()
    const user = userEvent.setup()

    await user.click(editButton(DEC_2))
    await user.click(editButton(DEC_3))

    expect(screen.getAllByRole('heading', { name: /^Add a meal for/ })).toHaveLength(1)
    expect(screen.getByRole('heading', { name: `Add a meal for ${DEC_3}` })).toBeInTheDocument()
  })

  it('adds an existing meal to the day', async () => {
    mockApi({ planPost: jsonResponse({ id: 'e9', date: '2026-12-03', mealId: '2' }, 201) })
    await renderMenu()
    const user = userEvent.setup()

    await user.click(editButton(DEC_3))
    await user.selectOptions(screen.getByLabelText('Choose a meal'), 'Soup')
    await user.click(screen.getByRole('button', { name: 'Add to calendar' }))

    // The panel closes and the meal now shows under Thursday
    expect(await screen.findByText('Soup')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /^Add a meal for/ })).not.toBeInTheDocument()
    expect(screen.getAllByText('Nothing planned')).toHaveLength(6)
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/plan',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ date: '2026-12-03', mealId: '2' }),
      })
    )
  })

  it('keeps the panel open and shows the error when adding fails', async () => {
    mockApi()
    await renderMenu()
    const user = userEvent.setup()

    await user.click(editButton(DEC_3))
    await user.selectOptions(screen.getByLabelText('Choose a meal'), 'Soup')
    await user.click(screen.getByRole('button', { name: 'Add to calendar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
    expect(screen.getByRole('heading', { name: `Add a meal for ${DEC_3}` })).toBeInTheDocument()
  })

  it('shows remove buttons only while editing, and removes the meal', async () => {
    mockApi({ plan: [{ id: 'e1', date: '2026-12-02', mealId: '2' }] })
    await renderMenu()
    const user = userEvent.setup()
    await screen.findByText('Soup')

    await user.click(editButton(DEC_2))
    await user.click(screen.getByRole('button', { name: `Remove Soup on ${DEC_2}` }))

    expect(await screen.findAllByText('Nothing planned')).toHaveLength(7)
    expect(fetchMock).toHaveBeenLastCalledWith('/api/plan/e1', { method: 'DELETE' })
  })

  it('keeps the meal and shows the error when removing fails', async () => {
    mockApi({
      plan: [{ id: 'e1', date: '2026-12-02', mealId: '2' }],
      planDelete: serverError(),
    })
    await renderMenu()
    const user = userEvent.setup()
    await screen.findByText('Soup')

    await user.click(editButton(DEC_2))
    await user.click(screen.getByRole('button', { name: `Remove Soup on ${DEC_2}` }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
    expect(screen.getByText('Soup')).toBeInTheDocument()
  })
})
