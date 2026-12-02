import { render, screen, waitFor, within } from '@testing-library/react'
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

const members = [
  { id: 'm1', name: 'Sami' },
  { id: 'm2', name: 'Alex' },
]
const tacos = { id: '1', title: 'Tacos', likedBy: ['m1'], ingredients: ['Tortillas', 'Beef'] }
const soup = { id: '2', title: 'Soup', likedBy: [], ingredients: [] }

function mockApi({
  meals = [tacos, soup],
  plan = [],
  attendance = [],
  usual = [],
  planPost = serverError(),
  planDelete = jsonResponse(null, 204),
}: {
  meals?: unknown[]
  plan?: unknown[]
  attendance?: unknown[]
  usual?: string[]
  planPost?: ReturnType<typeof jsonResponse>
  planDelete?: ReturnType<typeof jsonResponse>
} = {}) {
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url === '/api/members') return jsonResponse(members)
    if (url === '/api/meals') return jsonResponse(meals)
    if (url.startsWith('/api/plan?')) return jsonResponse(plan)
    if (url === '/api/attendance-default') return jsonResponse({ memberIds: usual })
    if (url.startsWith('/api/attendance?')) return jsonResponse(attendance)
    if (url.startsWith('/api/attendance/') && method === 'PUT') {
      return jsonResponse({ date: url.split('/').pop(), memberIds: JSON.parse(String(init?.body)).memberIds })
    }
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

/** Edit a day, then open its add-a-meal panel. */
async function openAddPanel(user: ReturnType<typeof userEvent.setup>, label: string) {
  await user.click(editButton(label))
  await user.click(screen.getByRole('button', { name: `Add a meal on ${label}` }))
}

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
  it('shows who is in and an Add a meal button when editing, but no meal panel yet', async () => {
    mockApi()
    await renderMenu()
    const user = userEvent.setup()

    await user.click(editButton(DEC_3))

    expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: `Add a meal on ${DEC_3}` })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /^Add a meal for/ })).not.toBeInTheDocument()
  })

  it('opens the add panel from Add a meal, closes it with Close, and stops editing with Done', async () => {
    mockApi()
    await renderMenu()
    const user = userEvent.setup()
    await openAddPanel(user, DEC_3)

    expect(screen.getByRole('heading', { name: `Add a meal for ${DEC_3}` })).toBeInTheDocument()
    // Who's in is ticked above, not repeated inside the panel
    expect(screen.getAllByRole('checkbox', { name: 'Sami is in for dinner' })).toHaveLength(1)

    await user.click(screen.getByRole('button', { name: 'Close' }))
    expect(screen.queryByRole('heading', { name: /^Add a meal for/ })).not.toBeInTheDocument()
    expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: `Edit ${DEC_3}` }))
    expect(screen.queryByRole('checkbox', { name: 'Sami is in for dinner' })).not.toBeInTheDocument()
  })

  it('only edits one day at a time', async () => {
    mockApi()
    await renderMenu()
    const user = userEvent.setup()

    await user.click(editButton(DEC_2))
    await openAddPanel(user, DEC_3)

    expect(screen.getAllByRole('checkbox', { name: 'Sami is in for dinner' })).toHaveLength(1)
    expect(screen.getAllByRole('heading', { name: /^Add a meal for/ })).toHaveLength(1)
    expect(screen.getByRole('heading', { name: `Add a meal for ${DEC_3}` })).toBeInTheDocument()
  })

  it('adds an existing meal to the day', async () => {
    mockApi({ planPost: jsonResponse({ id: 'e9', date: '2026-12-03', mealId: '2' }, 201) })
    await renderMenu()
    const user = userEvent.setup()

    await openAddPanel(user, DEC_3)
    await user.selectOptions(screen.getByLabelText('Choose a meal'), 'Soup')
    await user.click(screen.getByRole('button', { name: 'Add to calendar' }))

    // The panel closes, the day stays open for editing, and the meal shows under Thursday
    expect(await screen.findByText('Soup')).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /^Add a meal for/ })).not.toBeInTheDocument()
    expect(screen.getAllByText('Nothing planned')).toHaveLength(6)
    expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).toBeInTheDocument()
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

    await openAddPanel(user, DEC_3)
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

describe('WeekMenu who is in for dinner', () => {
  it('loads who is in for this week only', async () => {
    mockApi()
    await renderMenu()

    expect(fetchMock).toHaveBeenCalledWith('/api/attendance?from=2026-11-30&to=2026-12-06')
  })

  it('shows who is in under their day, and nothing on other days', async () => {
    mockApi({ attendance: [{ date: '2026-12-03', memberIds: ['m1', 'm2'] }] })
    await renderMenu()

    expect(await screen.findByText('In for dinner: Sami, Alex')).toBeInTheDocument()
    expect(screen.getAllByText(/^In for dinner/)).toHaveLength(1)
  })

  it('lets you change who is in while editing a day', async () => {
    mockApi({ attendance: [{ date: '2026-12-03', memberIds: ['m1'] }] })
    await renderMenu()
    const user = userEvent.setup()
    await screen.findByText('In for dinner: Sami')

    await user.click(editButton(DEC_3))
    expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).toBeChecked()
    await user.click(screen.getByRole('checkbox', { name: 'Alex is in for dinner' }))

    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Alex is in for dinner' })).toBeChecked()
    )
    await user.click(screen.getByRole('button', { name: `Edit ${DEC_3}` })) // Done
    expect(await screen.findByText('In for dinner: Sami, Alex')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/attendance/2026-12-03',
      expect.objectContaining({ method: 'PUT', body: JSON.stringify({ memberIds: ['m1', 'm2'] }) })
    )
  })

  it('lets you pick who is in without choosing a meal', async () => {
    mockApi({ meals: [] })
    await renderMenu()
    const user = userEvent.setup()

    await user.click(editButton(DEC_3))
    await user.click(screen.getByRole('checkbox', { name: 'Sami is in for dinner' }))
    await user.click(screen.getByRole('button', { name: `Edit ${DEC_3}` })) // Done

    expect(await screen.findByText('In for dinner: Sami')).toBeInTheDocument()
    expect(screen.getAllByText('Nothing planned')).toHaveLength(7)
    expect(fetchMock).not.toHaveBeenCalledWith('/api/plan', expect.anything())
  })

  it('suggests meals that everyone in likes first, without hiding the others', async () => {
    const both = { id: '3', title: 'Stew', likedBy: ['m1', 'm2'], ingredients: [] }
    mockApi({
      meals: [tacos, soup, both],
      attendance: [{ date: '2026-12-03', memberIds: ['m1', 'm2'] }],
    })
    await renderMenu()
    const user = userEvent.setup()
    await screen.findByText('In for dinner: Sami, Alex')

    await openAddPanel(user, DEC_3)

    const names = (label: string) =>
      within(
        screen.getByLabelText('Choose a meal').querySelector(`optgroup[label="${label}"]`) as HTMLElement
      )
        .getAllByRole('option')
        .map((o) => o.textContent)
    expect(names("Suggested for who's in")).toEqual(['Stew'])
    expect(names('Other meals')).toEqual(['Tacos', 'Soup'])
  })

  it('has no suggestions on a day where nobody is picked', async () => {
    mockApi()
    await renderMenu()
    const user = userEvent.setup()

    await openAddPanel(user, DEC_3)

    expect(screen.getByLabelText('Choose a meal').querySelector('optgroup')).toBeNull()
    expect(
      within(screen.getByLabelText('Choose a meal')).getAllByRole('option').map((o) => o.textContent)
    ).toEqual(['Select a meal…', 'Tacos', 'Soup'])
  })

  it('shows the error and keeps the old list when saving fails', async () => {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      if (url === '/api/members') return jsonResponse(members)
      if (url === '/api/meals') return jsonResponse([])
      if (url.startsWith('/api/plan?') || url.startsWith('/api/attendance?')) return jsonResponse([])
      if (init?.method === 'PUT') return serverError()
      throw new Error(`Unexpected request: ${url}`)
    })
    await renderMenu()
    const user = userEvent.setup()

    await user.click(editButton(DEC_3))
    await user.click(screen.getByRole('checkbox', { name: 'Sami is in for dinner' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).not.toBeChecked()
    )
    expect(screen.queryByText(/^In for dinner/)).not.toBeInTheDocument()
  })
})

describe('WeekMenu next week', () => {
  const plan = [
    { id: 'e1', date: '2026-12-02', mealId: '1' },
    { id: 'e2', date: '2026-12-08', mealId: '2' },
  ]

  /** Like the real API, only returns the plan days inside the asked-for range. */
  function mockRangedApi() {
    fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
      const inRange = <T extends { date: string }>(rows: T[]) => {
        const { searchParams } = new URL(url, 'http://localhost')
        return rows.filter(
          (r) => r.date >= searchParams.get('from')! && r.date <= searchParams.get('to')!
        )
      }
      if (url === '/api/members') return jsonResponse(members)
      if (url === '/api/meals') return jsonResponse([tacos, soup])
      if (url.startsWith('/api/plan?')) return jsonResponse(inRange(plan))
      if (url.startsWith('/api/attendance?')) {
        return jsonResponse(inRange([{ date: '2026-12-09', memberIds: ['m1'] }]))
      }
      if (url === '/api/plan' && init?.method === 'POST') {
        return jsonResponse({ id: 'e9', ...JSON.parse(String(init.body)) }, 201)
      }
      throw new Error(`Unexpected request: ${init?.method ?? 'GET'} ${url}`)
    })
  }

  it('starts on this week with a Next week button and no way back', async () => {
    mockRangedApi()
    await renderMenu()

    expect(screen.getByRole('heading', { level: 2, name: 'This week' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next week ›' })).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: '‹ This week' })).not.toBeInTheDocument()
  })

  it('shows next week, Monday to Sunday, with its own meals and who is in', async () => {
    mockRangedApi()
    await renderMenu()
    const user = userEvent.setup()
    await screen.findByText('Tacos')

    await user.click(screen.getByRole('button', { name: 'Next week ›' }))

    expect(await screen.findByRole('heading', { level: 2, name: 'Next week' })).toBeInTheDocument()
    expect(screen.getByText('7 December to 13 December 2026')).toBeInTheDocument()
    expect(
      screen.getAllByRole('heading', { level: 3 }).map((h) => h.textContent)
    ).toEqual([
      'Monday7 December', 'Tuesday8 December', 'Wednesday9 December',
      'Thursday10 December', 'Friday11 December', 'Saturday12 December', 'Sunday13 December',
    ])
    expect(await screen.findByText('Soup')).toBeInTheDocument()
    expect(screen.queryByText('Tacos')).not.toBeInTheDocument()
    expect(screen.getByText('In for dinner: Sami')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/plan?from=2026-12-07&to=2026-12-13')
    expect(fetchMock).toHaveBeenCalledWith('/api/attendance?from=2026-12-07&to=2026-12-13')
  })

  it("doesn't mark a day as today next week", async () => {
    mockRangedApi()
    await renderMenu()
    const user = userEvent.setup()

    await user.click(screen.getByRole('button', { name: 'Next week ›' }))
    await screen.findByRole('heading', { level: 2, name: 'Next week' })

    expect(document.querySelector('[aria-current="date"]')).toBeNull()
  })

  it('goes back to this week with the ‹ This week button', async () => {
    mockRangedApi()
    await renderMenu()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Next week ›' }))
    await screen.findByText('Soup')

    await user.click(screen.getByRole('button', { name: '‹ This week' }))

    expect(await screen.findByRole('heading', { level: 2, name: 'This week' })).toBeInTheDocument()
    expect(await screen.findByText('Tacos')).toBeInTheDocument()
    expect(screen.queryByText('Soup')).not.toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Next week ›' })).toBeInTheDocument()
  })

  it('stops editing when the week changes', async () => {
    mockRangedApi()
    await renderMenu()
    const user = userEvent.setup()
    await openAddPanel(user, DEC_3)
    expect(screen.getByRole('heading', { name: /^Add a meal for/ })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Next week ›' }))

    await screen.findByRole('heading', { level: 2, name: 'Next week' })
    expect(screen.queryByRole('heading', { name: /^Add a meal for/ })).not.toBeInTheDocument()
    expect(screen.queryByRole('checkbox', { name: /is in for dinner/ })).not.toBeInTheDocument()
  })

  it('can plan a meal on a day next week', async () => {
    mockRangedApi()
    await renderMenu()
    const user = userEvent.setup()
    await user.click(screen.getByRole('button', { name: 'Next week ›' }))
    await screen.findByText('Soup')

    await openAddPanel(user, 'Thursday 10 December 2026')
    await user.selectOptions(screen.getByLabelText('Choose a meal'), 'Tacos')
    await user.click(screen.getByRole('button', { name: 'Add to calendar' }))

    await waitFor(() => expect(screen.getByText('Tacos')).toBeInTheDocument())
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/plan',
      expect.objectContaining({ body: JSON.stringify({ date: '2026-12-10', mealId: '1' }) })
    )
  })

  it('crosses into the new year', async () => {
    mockRangedApi()
    render(<WeekMenu initialDate={new Date(2026, 11, 29)} />)
    const user = userEvent.setup()
    await screen.findByRole('heading', { level: 3, name: /^Monday/ })

    await user.click(screen.getByRole('button', { name: 'Next week ›' }))

    expect(await screen.findByText('4 January to 10 January 2027')).toBeInTheDocument()
  })
})

describe('WeekMenu usual attendees', () => {
  const putBodies = () =>
    fetchMock.mock.calls
      .filter(([url, init]) => String(url).startsWith('/api/attendance/') && init?.method === 'PUT')
      .map(([url, init]) => [url, init.body])

  it('ticks the usual people when you start editing a day that has nobody picked', async () => {
    mockApi({ usual: ['m1', 'm2'] })
    await renderMenu()
    const user = userEvent.setup()
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/attendance-default'))

    await user.click(editButton(DEC_3))

    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).toBeChecked()
    )
    expect(screen.getByRole('checkbox', { name: 'Alex is in for dinner' })).toBeChecked()
    expect(putBodies()).toEqual([
      ['/api/attendance/2026-12-03', JSON.stringify({ memberIds: ['m1', 'm2'] })],
    ])
  })

  it('does not tick anyone just for looking, only when editing starts', async () => {
    mockApi({ usual: ['m1'] })
    await renderMenu()

    expect(screen.queryByText(/^In for dinner/)).not.toBeInTheDocument()
    expect(putBodies()).toEqual([])
  })

  it('leaves a day alone when it already has people, or when you finish editing', async () => {
    mockApi({ usual: ['m1', 'm2'], attendance: [{ date: '2026-12-03', memberIds: ['m2'] }] })
    await renderMenu()
    const user = userEvent.setup()
    await screen.findByText('In for dinner: Alex')

    await user.click(editButton(DEC_3))
    expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).not.toBeChecked()
    await user.click(screen.getByRole('button', { name: `Edit ${DEC_3}` })) // Done

    expect(putBodies()).toEqual([])
  })

  it('does nothing when nobody is usually in', async () => {
    mockApi({ usual: [] })
    await renderMenu()
    const user = userEvent.setup()

    await user.click(editButton(DEC_3))

    expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).not.toBeChecked()
    expect(putBodies()).toEqual([])
  })
})
