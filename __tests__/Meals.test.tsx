import { render, screen, within } from '@testing-library/react'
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

const serverError = () => jsonResponse({ error: 'Internal server error' }, 500)

const members = [
  { id: 'm1', name: 'Sami' },
  { id: 'm2', name: 'Alex' },
]
const tacos = {
  id: '1',
  title: 'Tacos',
  likedBy: ['m1', 'm2'],
  ingredients: ['Tortillas', 'Beef'],
}
const soup = { id: '2', title: 'Soup', likedBy: [], ingredients: [] }

const INGREDIENTS = 'Ingredients (one per line)'

/** Answers each endpoint the page uses. `post` and `patch` are the replies to saving a meal. */
function mockApi({
  members: memberList = [],
  meals = [],
  post = serverError(),
  patch = serverError(),
}: {
  members?: unknown[]
  meals?: unknown[]
  post?: ReturnType<typeof jsonResponse>
  patch?: ReturnType<typeof jsonResponse>
} = {}) {
  fetchMock.mockImplementation(async (url: string, init?: RequestInit) => {
    if (url === '/api/members') return jsonResponse(memberList)
    if (url === '/api/meals' && init?.method === 'POST') return post
    if (url === '/api/meals') return jsonResponse(meals)
    if (url.startsWith('/api/meals/') && init?.method === 'PATCH') return patch
    throw new Error(`Unexpected request to ${url}`)
  })
}

function addForm() {
  return within(screen.getByRole('form', { name: 'Add a meal' }))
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

  it('has a box for the ingredients', async () => {
    mockApi({ members })
    render(<Meals />)
    await screen.findByRole('checkbox', { name: 'Sami' })

    expect(addForm().getByLabelText(INGREDIENTS)).toHaveValue('')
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
    mockApi({ members, meals: [tacos, soup] })
    render(<Meals />)

    expect(await screen.findByText('Tacos')).toBeInTheDocument()
    expect(screen.getByText('Liked by Sami, Alex')).toBeInTheDocument()
    expect(screen.getByText('Soup')).toBeInTheDocument()
    expect(screen.getByText(/nobody has been marked/i)).toBeInTheDocument()
  })

  it('lists the ingredients of a meal, and nothing for a meal without any', async () => {
    mockApi({ members, meals: [tacos, soup] })
    render(<Meals />)

    const list = await screen.findByRole('list', { name: 'Ingredients for Tacos' })

    expect(within(list).getAllByRole('listitem').map((li) => li.textContent)).toEqual([
      'Tortillas',
      'Beef',
    ])
    expect(
      screen.queryByRole('list', { name: 'Ingredients for Soup' })
    ).not.toBeInTheDocument()
  })

  it('skips likes from family members who have since been removed', async () => {
    mockApi({
      members,
      meals: [{ id: '1', title: 'Tacos', likedBy: ['gone', 'm1'], ingredients: [] }],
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
      url === '/api/members' ? jsonResponse([]) : serverError()
    )
    render(<Meals />)

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Internal server error'
    )
  })
})

describe('Meals adding a meal', () => {
  it('adds a meal with who likes it and its ingredients, then resets the form', async () => {
    const user = userEvent.setup()
    mockApi({
      members,
      post: jsonResponse(
        { id: '9', title: 'Tacos', likedBy: ['m1'], ingredients: ['Tortillas', 'Beef'] },
        201
      ),
    })
    render(<Meals />)
    await user.click(await screen.findByRole('checkbox', { name: 'Sami' }))

    await user.type(addForm().getByLabelText('Meal title'), 'Tacos')
    await user.type(addForm().getByLabelText(INGREDIENTS), 'Tortillas{Enter}Beef')
    await user.click(addForm().getByRole('button', { name: 'Add meal' }))

    expect(await screen.findByText('Liked by Sami')).toBeInTheDocument()
    expect(
      screen.getByRole('list', { name: 'Ingredients for Tacos' })
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/meals',
      expect.objectContaining({
        method: 'POST',
        body: JSON.stringify({
          title: 'Tacos',
          likedBy: ['m1'],
          ingredients: ['Tortillas', 'Beef'],
        }),
      })
    )
    expect(addForm().getByLabelText('Meal title')).toHaveValue('')
    expect(addForm().getByLabelText(INGREDIENTS)).toHaveValue('')
    expect(screen.getByRole('checkbox', { name: 'Sami' })).not.toBeChecked()
  })

  it('adds a meal that nobody has been ticked for and has no ingredients', async () => {
    const user = userEvent.setup()
    mockApi({
      members,
      post: jsonResponse({ id: '9', title: 'Soup', likedBy: [], ingredients: [] }, 201),
    })
    render(<Meals />)
    await screen.findByRole('checkbox', { name: 'Sami' })

    await user.type(addForm().getByLabelText('Meal title'), 'Soup')
    await user.click(addForm().getByRole('button', { name: 'Add meal' }))

    expect(await screen.findByText('Soup')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/meals',
      expect.objectContaining({
        body: JSON.stringify({ title: 'Soup', likedBy: [], ingredients: [] }),
      })
    )
  })

  it('lets you untick a member', async () => {
    const user = userEvent.setup()
    mockApi({
      members,
      post: jsonResponse({ id: '9', title: 'Soup', likedBy: ['m2'], ingredients: [] }, 201),
    })
    render(<Meals />)
    const sami = await screen.findByRole('checkbox', { name: 'Sami' })

    await user.click(sami)
    await user.click(screen.getByRole('checkbox', { name: 'Alex' }))
    await user.click(sami)
    expect(sami).not.toBeChecked()

    await user.type(addForm().getByLabelText('Meal title'), 'Soup')
    await user.click(addForm().getByRole('button', { name: 'Add meal' }))

    await screen.findByText('Soup')
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/meals',
      expect.objectContaining({
        body: JSON.stringify({ title: 'Soup', likedBy: ['m2'], ingredients: [] }),
      })
    )
  })

  it('disables the add button until a title is entered', async () => {
    const user = userEvent.setup()
    mockApi({ members })
    render(<Meals />)
    await screen.findByRole('checkbox', { name: 'Sami' })

    const button = addForm().getByRole('button', { name: 'Add meal' })
    expect(button).toBeDisabled()

    await user.type(addForm().getByLabelText('Meal title'), '   ')
    expect(button).toBeDisabled()

    await user.type(addForm().getByLabelText('Meal title'), 'Tacos')
    expect(button).toBeEnabled()
  })

  it('keeps the form as it was and shows the error when adding fails', async () => {
    const user = userEvent.setup()
    mockApi({ members, post: serverError() })
    render(<Meals />)
    await user.click(await screen.findByRole('checkbox', { name: 'Sami' }))

    await user.type(addForm().getByLabelText('Meal title'), 'Tacos')
    await user.type(addForm().getByLabelText(INGREDIENTS), 'Beef')
    await user.click(addForm().getByRole('button', { name: 'Add meal' }))

    expect(await screen.findByRole('alert')).toHaveTextContent(
      'Internal server error'
    )
    expect(addForm().getByLabelText('Meal title')).toHaveValue('Tacos')
    expect(addForm().getByLabelText(INGREDIENTS)).toHaveValue('Beef')
    expect(screen.getByRole('checkbox', { name: 'Sami' })).toBeChecked()
    expect(screen.getByText(/no meals yet/i)).toBeInTheDocument()
  })
})

describe('Meals editing a meal', () => {
  function editForm(title: string) {
    return within(screen.getByRole('form', { name: `Edit ${title}` }))
  }

  async function startEditing(title: string) {
    const user = userEvent.setup()
    render(<Meals />)
    await user.click(await screen.findByRole('button', { name: `Edit ${title}` }))
    return user
  }

  it('shows an Edit button for each meal', async () => {
    mockApi({ members, meals: [tacos, soup] })
    render(<Meals />)

    expect(await screen.findByRole('button', { name: 'Edit Tacos' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Edit Soup' })).toBeInTheDocument()
  })

  it('opens a form with the meal as it is now', async () => {
    mockApi({ members, meals: [tacos] })
    await startEditing('Tacos')

    expect(editForm('Tacos').getByLabelText('Meal title')).toHaveValue('Tacos')
    expect(editForm('Tacos').getByRole('checkbox', { name: 'Sami' })).toBeChecked()
    expect(editForm('Tacos').getByRole('checkbox', { name: 'Alex' })).toBeChecked()
    expect(editForm('Tacos').getByLabelText(INGREDIENTS)).toHaveValue('Tortillas\nBeef')
  })

  it('saves the changes and shows them in the list', async () => {
    mockApi({
      members,
      meals: [tacos, soup],
      patch: jsonResponse(
        { id: '1', title: 'Fish tacos', likedBy: ['m1'], ingredients: ['Fish', 'Lime'] },
        200
      ),
    })
    const user = await startEditing('Tacos')

    const form = editForm('Tacos')
    await user.clear(form.getByLabelText('Meal title'))
    await user.type(form.getByLabelText('Meal title'), 'Fish tacos')
    await user.click(form.getByRole('checkbox', { name: 'Alex' }))
    await user.clear(form.getByLabelText(INGREDIENTS))
    await user.type(form.getByLabelText(INGREDIENTS), 'Fish{Enter}Lime')
    await user.click(form.getByRole('button', { name: 'Save' }))

    expect(await screen.findByText('Fish tacos')).toBeInTheDocument()
    expect(screen.getByText('Liked by Sami')).toBeInTheDocument()
    expect(
      within(screen.getByRole('list', { name: 'Ingredients for Fish tacos' }))
        .getAllByRole('listitem')
        .map((li) => li.textContent)
    ).toEqual(['Fish', 'Lime'])
    expect(screen.queryByText('Tacos')).not.toBeInTheDocument()
    expect(screen.queryByRole('form', { name: /^Edit / })).not.toBeInTheDocument()
    expect(screen.getByText('Soup')).toBeInTheDocument() // the other meal is untouched
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/meals/1',
      expect.objectContaining({
        method: 'PATCH',
        body: JSON.stringify({
          title: 'Fish tacos',
          likedBy: ['m1'],
          ingredients: ['Fish', 'Lime'],
        }),
      })
    )
  })

  it('can add ingredients to a meal that has none', async () => {
    mockApi({
      members,
      meals: [soup],
      patch: jsonResponse({ ...soup, ingredients: ['Carrots', 'Stock'] }, 200),
    })
    const user = await startEditing('Soup')

    await user.type(editForm('Soup').getByLabelText(INGREDIENTS), 'Carrots{Enter}Stock')
    await user.click(editForm('Soup').getByRole('button', { name: 'Save' }))

    expect(
      await screen.findByRole('list', { name: 'Ingredients for Soup' })
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/meals/2',
      expect.objectContaining({
        body: JSON.stringify({
          title: 'Soup',
          likedBy: [],
          ingredients: ['Carrots', 'Stock'],
        }),
      })
    )
  })

  it('leaves out likes from removed family members when saving', async () => {
    mockApi({
      members,
      meals: [{ id: '1', title: 'Tacos', likedBy: ['gone', 'm1'], ingredients: [] }],
      patch: jsonResponse({ id: '1', title: 'Tacos', likedBy: ['m1'], ingredients: [] }),
    })
    const user = await startEditing('Tacos')

    await user.click(editForm('Tacos').getByRole('button', { name: 'Save' }))

    await screen.findByRole('button', { name: 'Edit Tacos' })
    expect(fetchMock).toHaveBeenLastCalledWith(
      '/api/meals/1',
      expect.objectContaining({
        body: JSON.stringify({ title: 'Tacos', likedBy: ['m1'], ingredients: [] }),
      })
    )
  })

  it('cancels without saving', async () => {
    mockApi({ members, meals: [tacos] })
    const user = await startEditing('Tacos')

    await user.type(editForm('Tacos').getByLabelText('Meal title'), ' changed')
    await user.click(editForm('Tacos').getByRole('button', { name: 'Cancel' }))

    expect(screen.getByText('Tacos')).toBeInTheDocument()
    expect(screen.queryByRole('form', { name: /^Edit / })).not.toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2) // just the initial loads
  })

  it('starts again from the saved meal after cancelling', async () => {
    mockApi({ members, meals: [tacos] })
    const user = await startEditing('Tacos')
    await user.type(editForm('Tacos').getByLabelText('Meal title'), ' changed')
    await user.click(editForm('Tacos').getByRole('button', { name: 'Cancel' }))

    await user.click(screen.getByRole('button', { name: 'Edit Tacos' }))

    expect(editForm('Tacos').getByLabelText('Meal title')).toHaveValue('Tacos')
  })

  it('stays open with what was typed and shows the error when saving fails', async () => {
    mockApi({ members, meals: [tacos], patch: serverError() })
    const user = await startEditing('Tacos')

    await user.type(editForm('Tacos').getByLabelText('Meal title'), ' extra')
    await user.click(editForm('Tacos').getByRole('button', { name: 'Save' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
    expect(editForm('Tacos').getByLabelText('Meal title')).toHaveValue('Tacos extra')
  })

  it('disables Save when the title is cleared', async () => {
    mockApi({ members, meals: [tacos] })
    const user = await startEditing('Tacos')

    await user.clear(editForm('Tacos').getByLabelText('Meal title'))

    expect(editForm('Tacos').getByRole('button', { name: 'Save' })).toBeDisabled()
  })

  it('disables the other Edit buttons while one meal is being edited', async () => {
    mockApi({ members, meals: [tacos, soup] })
    const user = await startEditing('Tacos')

    expect(screen.getByRole('button', { name: 'Edit Soup' })).toBeDisabled()

    await user.click(editForm('Tacos').getByRole('button', { name: 'Cancel' }))

    expect(screen.getByRole('button', { name: 'Edit Soup' })).toBeEnabled()
  })
})
