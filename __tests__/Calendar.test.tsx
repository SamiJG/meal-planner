import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import Calendar from '@/components/Calendar'

const fetchMock = jest.fn()

// Wednesday 2 December 2026
const TODAY = new Date(2026, 11, 2)
const DEC_2 = 'Wednesday 2 December 2026'
const DEC_3 = 'Thursday 3 December 2026'

function jsonResponse(body: unknown, status = 200) {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: async () => body,
  }
}

const serverError = () => jsonResponse({ error: 'Internal server error' }, 500)

const members = [
  { id: 'm1', name: 'Sami' },
  { id: 'm2', name: 'Alex' },
]
const tacos = { id: '1', title: 'Tacos', likedBy: ['m1'], ingredients: [] }
const soup = { id: '2', title: 'Soup', likedBy: [], ingredients: [] }

/** Answers each endpoint the calendar uses. The POST and DELETE replies can be overridden. */
function mockApi({
  meals = [],
  plan = [],
  attendance = [],
  usual = [],
  attendancePut = (body: { memberIds: string[] }, url: string) =>
    jsonResponse({ date: url.split('/').pop(), memberIds: body.memberIds }),
  mealPost = serverError(),
  planPost = serverError(),
  planDelete = jsonResponse(null, 204),
}: {
  meals?: unknown[]
  plan?: unknown[]
  attendance?: unknown[]
  usual?: string[]
  attendancePut?: (body: { memberIds: string[] }, url: string) => ReturnType<typeof jsonResponse>
  mealPost?: ReturnType<typeof jsonResponse>
  planPost?: ReturnType<typeof jsonResponse>
  planDelete?: ReturnType<typeof jsonResponse>
} = {}) {
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? 'GET'
    if (url === '/api/members') return jsonResponse(members)
    if (url === '/api/meals' && method === 'POST') return mealPost
    if (url === '/api/meals') return jsonResponse(meals)
    if (url.startsWith('/api/plan?')) return jsonResponse(plan)
    if (url === '/api/attendance-default') return jsonResponse({ memberIds: usual })
    if (url.startsWith('/api/attendance?')) return jsonResponse(attendance)
    if (url.startsWith('/api/attendance/') && method === 'PUT') {
      return attendancePut(JSON.parse(String(init?.body)), url)
    }
    if (url === '/api/plan' && method === 'POST') return planPost
    if (url.startsWith('/api/plan/') && method === 'DELETE') return planDelete
    throw new Error(`Unexpected request: ${method} ${url}`)
  })
}

function addButton(label: string) {
  return screen.getByRole('button', { name: `Add meal on ${label}` })
}

function panelHeading(label: string) {
  return screen.queryByRole('heading', { name: `Add a meal for ${label}` })
}

beforeEach(() => {
  fetchMock.mockReset()
  global.fetch = fetchMock
})

describe('Calendar month view', () => {
  it('shows the current month and marks today', async () => {
    mockApi()
    const { container } = render(<Calendar initialDate={TODAY} />)

    expect(
      await screen.findByRole('heading', { level: 2, name: 'December 2026' })
    ).toBeInTheDocument()
    expect(container.querySelector('[aria-current="date"]')).toHaveTextContent(/^2$/)
  })

  it('starts the week on Monday', async () => {
    mockApi()
    render(<Calendar initialDate={TODAY} />)

    const headers = await screen.findAllByRole('columnheader')

    expect(headers.map((h) => h.textContent)).toEqual([
      'Mon',
      'Tue',
      'Wed',
      'Thu',
      'Fri',
      'Sat',
      'Sun',
    ])
  })

  it('shows days from the neighbouring months to fill the first and last weeks', async () => {
    mockApi()
    render(<Calendar initialDate={TODAY} />)
    await screen.findByRole('heading', { level: 2, name: 'December 2026' })

    expect(addButton('Monday 30 November 2026')).toBeInTheDocument()
    expect(addButton('Sunday 3 January 2027')).toBeInTheDocument()
  })

  it('loads the planned meals for every day on show', async () => {
    mockApi()
    render(<Calendar initialDate={TODAY} />)
    await screen.findByRole('heading', { level: 2, name: 'December 2026' })

    await screen.findByRole('button', { name: `Add meal on ${DEC_2}` })
    expect(fetchMock).toHaveBeenCalledWith('/api/plan?from=2026-11-30&to=2027-01-03')
  })

  it('shows a planned meal on its day', async () => {
    mockApi({
      meals: [tacos],
      plan: [{ id: 'p1', date: '2026-12-02', mealId: '1' }],
    })
    render(<Calendar initialDate={TODAY} />)

    expect(
      await screen.findByRole('button', { name: `Remove Tacos on ${DEC_2}` })
    ).toBeInTheDocument()
    expect(screen.getByText('Tacos')).toBeInTheDocument()
  })

  it('shows more than one meal on the same day', async () => {
    mockApi({
      meals: [tacos, soup],
      plan: [
        { id: 'p1', date: '2026-12-02', mealId: '1' },
        { id: 'p2', date: '2026-12-02', mealId: '2' },
      ],
    })
    render(<Calendar initialDate={TODAY} />)

    expect(
      await screen.findByRole('button', { name: `Remove Tacos on ${DEC_2}` })
    ).toBeInTheDocument()
    expect(
      screen.getByRole('button', { name: `Remove Soup on ${DEC_2}` })
    ).toBeInTheDocument()
  })

  it('moves to the next and previous month and loads their days', async () => {
    const user = userEvent.setup()
    mockApi()
    render(<Calendar initialDate={TODAY} />)
    await screen.findByRole('heading', { level: 2, name: 'December 2026' })

    await user.click(screen.getByRole('button', { name: 'Next month' }))
    expect(
      await screen.findByRole('heading', { level: 2, name: 'January 2027' })
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/plan?from=2026-12-28&to=2027-01-31')

    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    await user.click(screen.getByRole('button', { name: 'Previous month' }))
    expect(
      await screen.findByRole('heading', { level: 2, name: 'November 2026' })
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith('/api/plan?from=2026-10-26&to=2026-12-06')
  })

  it('goes back to the current month with Today', async () => {
    const user = userEvent.setup()
    mockApi()
    render(<Calendar initialDate={TODAY} />)
    await screen.findByRole('heading', { level: 2, name: 'December 2026' })

    await user.click(screen.getByRole('button', { name: 'Next month' }))
    await user.click(screen.getByRole('button', { name: 'Next month' }))
    await user.click(screen.getByRole('button', { name: 'Today' }))

    expect(
      await screen.findByRole('heading', { level: 2, name: 'December 2026' })
    ).toBeInTheDocument()
  })

  it('shows an error when the calendar cannot be loaded', async () => {
    fetchMock.mockImplementation(async (url: string) =>
      url.startsWith('/api/plan?') ? jsonResponse([]) : serverError()
    )
    render(<Calendar initialDate={TODAY} />)

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
  })
})

describe('Calendar add meal panel', () => {
  async function openPanel(label = DEC_2) {
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)
    await user.click(await screen.findByRole('button', { name: `Add meal on ${label}` }))
    return user
  }

  it('opens for the chosen day and closes again', async () => {
    mockApi({ meals: [tacos] })
    const user = await openPanel()

    expect(panelHeading(DEC_2)).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Close' }))

    expect(panelHeading(DEC_2)).not.toBeInTheDocument()
  })

  it('switches to another day, starting afresh', async () => {
    mockApi({ meals: [tacos, soup] })
    const user = await openPanel()
    await user.selectOptions(await screen.findByLabelText('Choose a meal'), 'Soup')

    await user.click(addButton(DEC_3))

    expect(panelHeading(DEC_3)).toBeInTheDocument()
    expect(panelHeading(DEC_2)).not.toBeInTheDocument()
    expect(await screen.findByLabelText('Choose a meal')).toHaveValue('')
  })

  it('closes when you change month', async () => {
    mockApi({ meals: [tacos] })
    const user = await openPanel()

    await user.click(screen.getByRole('button', { name: 'Next month' }))

    expect(panelHeading(DEC_2)).not.toBeInTheDocument()
  })

  it('says so when there are no meals to choose from', async () => {
    mockApi({ meals: [] })
    await openPanel()

    expect(await screen.findByText(/haven't added any meals yet/i)).toBeInTheDocument()
    expect(screen.queryByLabelText('Choose a meal')).not.toBeInTheDocument()
  })

  it('keeps Add to calendar disabled until a meal is chosen', async () => {
    mockApi({ meals: [tacos, soup] })
    const user = await openPanel()
    const select = await screen.findByLabelText('Choose a meal')

    const button = screen.getByRole('button', { name: 'Add to calendar' })
    expect(button).toBeDisabled()

    await user.selectOptions(select, 'Tacos')
    expect(button).toBeEnabled()
  })

  it('adds an existing meal to the day', async () => {
    mockApi({
      meals: [tacos, soup],
      planPost: jsonResponse({ id: 'p9', date: '2026-12-02', mealId: '2' }, 201),
    })
    const user = await openPanel()

    await user.selectOptions(await screen.findByLabelText('Choose a meal'), 'Soup')
    await user.click(screen.getByRole('button', { name: 'Add to calendar' }))

    expect(
      await screen.findByRole('button', { name: `Remove Soup on ${DEC_2}` })
    ).toBeInTheDocument()
    expect(panelHeading(DEC_2)).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/plan',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ date: '2026-12-02', mealId: '2' }),
      })
    )
  })

  it('keeps the panel open and shows the error when adding fails', async () => {
    mockApi({
      meals: [tacos],
      planPost: jsonResponse({ error: 'Unknown meal' }, 400),
    })
    const user = await openPanel()

    await user.selectOptions(await screen.findByLabelText('Choose a meal'), 'Tacos')
    await user.click(screen.getByRole('button', { name: 'Add to calendar' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Unknown meal')
    expect(panelHeading(DEC_2)).toBeInTheDocument()
    expect(screen.queryByRole('button', { name: /^Remove / })).not.toBeInTheDocument()
  })

  it('creates a new meal and puts it on the day', async () => {
    mockApi({
      meals: [],
      mealPost: jsonResponse({ id: '7', title: 'Pasta', likedBy: ['m1'], ingredients: ['Penne'] }, 201),
      planPost: jsonResponse({ id: 'p1', date: '2026-12-02', mealId: '7' }, 201),
    })
    const user = await openPanel()

    await user.type(screen.getByLabelText('Meal title'), 'Pasta')
    await user.click(await screen.findByRole('checkbox', { name: 'Sami' }))
    await user.type(screen.getByLabelText('Ingredients (one per line)'), 'Penne')
    await user.click(
      screen.getByRole('button', { name: 'Create and add to calendar' })
    )

    expect(
      await screen.findByRole('button', { name: `Remove Pasta on ${DEC_2}` })
    ).toBeInTheDocument()
    expect(panelHeading(DEC_2)).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/meals',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ title: 'Pasta', likedBy: ['m1'], ingredients: ['Penne'] }),
      })
    )
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/plan',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({ date: '2026-12-02', mealId: '7' }),
      })
    )
  })

  it('offers the new meal in the list when it was saved but not planned', async () => {
    mockApi({
      meals: [],
      mealPost: jsonResponse({ id: '7', title: 'Pasta', likedBy: [], ingredients: [] }, 201),
      planPost: serverError(),
    })
    const user = await openPanel()

    await user.type(screen.getByLabelText('Meal title'), 'Pasta')
    await user.click(
      screen.getByRole('button', { name: 'Create and add to calendar' })
    )

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'The meal was saved, but could not be added to the calendar: Internal server error'
    )
    expect(panelHeading(DEC_2)).toBeInTheDocument()
    expect(await screen.findByRole('option', { name: 'Pasta' })).toBeInTheDocument()
  })

  it('does not plan anything when the new meal cannot be saved', async () => {
    mockApi({ meals: [], mealPost: serverError() })
    const user = await openPanel()

    await user.type(screen.getByLabelText('Meal title'), 'Pasta')
    await user.click(
      screen.getByRole('button', { name: 'Create and add to calendar' })
    )

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
    expect(screen.getByLabelText('Meal title')).toHaveValue('Pasta')
    expect(fetchMock).not.toHaveBeenCalledWith('/api/plan', expect.anything())
  })
})

describe('Calendar removing a meal', () => {
  const plan = [{ id: 'p1', date: '2026-12-02', mealId: '1' }]

  it('removes the meal from the day', async () => {
    const user = userEvent.setup()
    mockApi({ meals: [tacos], plan })
    render(<Calendar initialDate={TODAY} />)

    await user.click(
      await screen.findByRole('button', { name: `Remove Tacos on ${DEC_2}` })
    )

    expect(screen.queryByText('Tacos')).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith('/api/plan/p1', { method: 'DELETE' })
  })

  it('keeps the meal and shows the error when removing fails', async () => {
    const user = userEvent.setup()
    mockApi({
      meals: [tacos],
      plan,
      planDelete: jsonResponse({ error: 'Entry not found' }, 404),
    })
    render(<Calendar initialDate={TODAY} />)

    await user.click(
      await screen.findByRole('button', { name: `Remove Tacos on ${DEC_2}` })
    )

    expect(await screen.findByRole('alert')).toHaveTextContent('Entry not found')
    expect(screen.getByText('Tacos')).toBeInTheDocument()
  })
})

describe('Calendar who is in for dinner', () => {
  const DEC_2_KEY = '2026-12-02'

  it('loads who is in for every day on show', async () => {
    mockApi()
    render(<Calendar initialDate={TODAY} />)
    await screen.findByRole('button', { name: `Add meal on ${DEC_2}` })

    expect(fetchMock).toHaveBeenCalledWith('/api/attendance?from=2026-11-30&to=2027-01-03')
  })

  it('shows who is in on their day, and nothing on other days', async () => {
    mockApi({ attendance: [{ date: DEC_2_KEY, memberIds: ['m1', 'm2'] }] })
    render(<Calendar initialDate={TODAY} />)

    expect(await screen.findByText('In: Sami, Alex')).toBeInTheDocument()
    expect(screen.getAllByText(/^In: /)).toHaveLength(1)
  })

  it('skips people who are no longer family members', async () => {
    mockApi({ attendance: [{ date: DEC_2_KEY, memberIds: ['gone', 'm2'] }] })
    render(<Calendar initialDate={TODAY} />)

    expect(await screen.findByText('In: Alex')).toBeInTheDocument()
  })

  it('shows who is in as ticked boxes when adding a meal to the day', async () => {
    mockApi({ attendance: [{ date: DEC_2_KEY, memberIds: ['m2'] }] })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)
    await screen.findByText('In: Alex')

    await user.click(addButton(DEC_2))

    expect(screen.getByRole('checkbox', { name: 'Alex is in for dinner' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).not.toBeChecked()
  })

  it('saves who is in when someone is ticked', async () => {
    mockApi()
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)
    await user.click(await screen.findByRole('button', { name: `Add meal on ${DEC_2}` }))

    await user.click(screen.getByRole('checkbox', { name: 'Sami is in for dinner' }))
    await user.click(screen.getByRole('checkbox', { name: 'Alex is in for dinner' }))

    expect(await screen.findByText('In: Sami, Alex')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/attendance/2026-12-02',
      expect.objectContaining({ method: 'PUT', body: JSON.stringify({ memberIds: ['m1', 'm2'] }) })
    )
  })

  it('removes the line when everyone is unticked', async () => {
    mockApi({ attendance: [{ date: DEC_2_KEY, memberIds: ['m1'] }] })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)
    await screen.findByText('In: Sami')
    await user.click(addButton(DEC_2))

    await user.click(screen.getByRole('checkbox', { name: 'Sami is in for dinner' }))

    await waitFor(() => expect(screen.queryByText(/^In: /)).not.toBeInTheDocument())
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/attendance/2026-12-02',
      expect.objectContaining({ body: JSON.stringify({ memberIds: [] }) })
    )
  })

  it('keeps things as they were and shows the error when saving fails', async () => {
    mockApi({ attendancePut: () => serverError() })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)
    await user.click(await screen.findByRole('button', { name: `Add meal on ${DEC_2}` }))

    await user.click(screen.getByRole('checkbox', { name: 'Sami is in for dinner' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
    expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).not.toBeChecked()
    expect(screen.queryByText(/^In: /)).not.toBeInTheDocument()
  })

  const tacosForSami = { id: '1', title: 'Tacos', likedBy: ['m1'], ingredients: [] }
  const soupForAlex = { id: '2', title: 'Soup', likedBy: ['m2'], ingredients: [] }
  const stew = { id: '3', title: 'Stew', likedBy: ['m1', 'm2'], ingredients: [] }

  function optionNames(groupLabel?: string) {
    const select = screen.getByLabelText('Choose a meal')
    const scope = groupLabel ? select.querySelector(`optgroup[label="${groupLabel}"]`) : select
    return within(scope as HTMLElement).getAllByRole('option').map((o) => o.textContent)
  }

  it('lists every meal with no suggestions when nobody is picked', async () => {
    mockApi({ meals: [tacosForSami, soupForAlex, stew] })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)
    await user.click(await screen.findByRole('button', { name: `Add meal on ${DEC_2}` }))

    expect(optionNames()).toEqual(['Select a meal…', 'Tacos', 'Soup', 'Stew'])
    expect(screen.getByLabelText('Choose a meal').querySelector('optgroup')).toBeNull()
    expect(screen.queryByText(/no meal is liked by everyone/i)).not.toBeInTheDocument()
  })

  it('puts meals everyone who is in likes at the top, and keeps the rest below', async () => {
    mockApi({
      meals: [tacosForSami, soupForAlex, stew],
      attendance: [{ date: DEC_2_KEY, memberIds: ['m1', 'm2'] }],
    })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)
    await screen.findByText('In: Sami, Alex')

    await user.click(addButton(DEC_2))

    expect(optionNames("Suggested for who's in")).toEqual(['Stew'])
    expect(optionNames('Other meals')).toEqual(['Tacos', 'Soup'])
  })

  it('lets you choose a meal that was not suggested', async () => {
    mockApi({
      meals: [tacosForSami, stew],
      attendance: [{ date: DEC_2_KEY, memberIds: ['m1', 'm2'] }],
      planPost: jsonResponse({ id: 'p9', date: DEC_2_KEY, mealId: '1' }, 201),
    })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)
    await screen.findByText('In: Sami, Alex')
    await user.click(addButton(DEC_2))

    await user.selectOptions(screen.getByLabelText('Choose a meal'), 'Tacos')
    await user.click(screen.getByRole('button', { name: 'Add to calendar' }))

    expect(await screen.findByRole('button', { name: `Remove Tacos on ${DEC_2}` })).toBeInTheDocument()
  })

  it('updates the suggestions as people are ticked', async () => {
    mockApi({ meals: [tacosForSami, soupForAlex, stew] })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)
    await user.click(await screen.findByRole('button', { name: `Add meal on ${DEC_2}` }))

    await user.click(screen.getByRole('checkbox', { name: 'Sami is in for dinner' }))

    await waitFor(() => expect(optionNames("Suggested for who's in")).toEqual(['Tacos', 'Stew']))
    expect(optionNames('Other meals')).toEqual(['Soup'])
  })

  it('says so when nothing is liked by everyone who is in, and still lists every meal', async () => {
    mockApi({
      meals: [tacosForSami, soupForAlex],
      attendance: [{ date: DEC_2_KEY, memberIds: ['m1', 'm2'] }],
    })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)
    await screen.findByText('In: Sami, Alex')

    await user.click(addButton(DEC_2))

    expect(screen.getByText(/no meal is liked by everyone/i)).toBeInTheDocument()
    expect(optionNames()).toEqual(['Select a meal…', 'Tacos', 'Soup'])
  })
})

describe('Calendar usual attendees', () => {
  const putCalls = () =>
    fetchMock.mock.calls.filter(([url, init]) => String(url).startsWith('/api/attendance/') && init?.method === 'PUT')

  it('ticks the usual people when you open a day that has nobody picked', async () => {
    mockApi({ usual: ['m1', 'm2'] })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)
    await waitFor(() => expect(fetchMock).toHaveBeenCalledWith('/api/attendance-default'))

    await user.click(await screen.findByRole('button', { name: `Add meal on ${DEC_2}` }))

    await waitFor(() =>
      expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).toBeChecked()
    )
    expect(screen.getByRole('checkbox', { name: 'Alex is in for dinner' })).toBeChecked()
    expect(await screen.findByText('In: Sami, Alex')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/attendance/2026-12-02',
      expect.objectContaining({ body: JSON.stringify({ memberIds: ['m1', 'm2'] }) })
    )
  })

  it('lets you untick them afterwards', async () => {
    mockApi({ usual: ['m1', 'm2'] })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)
    await user.click(await screen.findByRole('button', { name: `Add meal on ${DEC_2}` }))
    await screen.findByText('In: Sami, Alex')

    await user.click(screen.getByRole('checkbox', { name: 'Alex is in for dinner' }))

    expect(await screen.findByText('In: Sami')).toBeInTheDocument()
  })

  it('leaves a day alone when it already has people', async () => {
    mockApi({ usual: ['m1', 'm2'], attendance: [{ date: '2026-12-02', memberIds: ['m2'] }] })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)
    await screen.findByText('In: Alex')

    await user.click(addButton(DEC_2))

    expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).not.toBeChecked()
    expect(putCalls()).toHaveLength(0)
  })

  it('does nothing when nobody is usually in', async () => {
    mockApi({ usual: [] })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)

    await user.click(await screen.findByRole('button', { name: `Add meal on ${DEC_2}` }))

    expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).not.toBeChecked()
    expect(putCalls()).toHaveLength(0)
  })

  it('skips usual people who are no longer family members', async () => {
    mockApi({ usual: ['gone', 'm2'] })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)

    await user.click(await screen.findByRole('button', { name: `Add meal on ${DEC_2}` }))

    expect(await screen.findByText('In: Alex')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/attendance/2026-12-02',
      expect.objectContaining({ body: JSON.stringify({ memberIds: ['m2'] }) })
    )
  })

  it('shows the error and ticks nobody when saving the usual people fails', async () => {
    mockApi({ usual: ['m1'], attendancePut: () => serverError() })
    const user = userEvent.setup()
    render(<Calendar initialDate={TODAY} />)

    await user.click(await screen.findByRole('button', { name: `Add meal on ${DEC_2}` }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
    expect(screen.getByRole('checkbox', { name: 'Sami is in for dinner' })).not.toBeChecked()
  })
})
