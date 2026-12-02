import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import type { ComponentProps } from 'react'
import MealForm, { parseIngredients } from '@/components/MealForm'
import type { Meal, MealValues } from '@/lib/meals'

const members = [
  { id: 'm1', name: 'Sami' },
  { id: 'm2', name: 'Alex' },
]

const INGREDIENTS = 'Ingredients (one per line)'

function setup(props: Partial<ComponentProps<typeof MealForm>> = {}) {
  const save = jest.fn(
    async (values: MealValues): Promise<Meal> => ({ id: 'new', ...values })
  )
  const onSaved = jest.fn()
  render(
    <MealForm
      members={members}
      membersLoading={false}
      save={save}
      onSaved={onSaved}
      {...props}
    />
  )
  return { save, onSaved, user: userEvent.setup() }
}

describe('parseIngredients', () => {
  it('makes one ingredient per line', () => {
    expect(parseIngredients('Flour\nEggs\nMilk')).toEqual(['Flour', 'Eggs', 'Milk'])
  })

  it('trims each line and skips blank ones, including Windows line endings', () => {
    expect(parseIngredients('  Flour  \r\n\r\n   \r\n Eggs ')).toEqual(['Flour', 'Eggs'])
  })

  it('gives an empty list for no text', () => {
    expect(parseIngredients('')).toEqual([])
    expect(parseIngredients('  \n \n')).toEqual([])
  })
})

describe('MealForm adding a meal', () => {
  it('saves the title, who likes it and the ingredients', async () => {
    const { save, onSaved, user } = setup()

    await user.type(screen.getByLabelText('Meal title'), 'Pancakes')
    await user.click(screen.getByRole('checkbox', { name: 'Sami' }))
    await user.type(screen.getByLabelText(INGREDIENTS), 'Flour{Enter}Eggs')
    await user.click(screen.getByRole('button', { name: 'Add meal' }))

    expect(save).toHaveBeenCalledWith({
      title: 'Pancakes',
      likedBy: ['m1'],
      ingredients: ['Flour', 'Eggs'],
    })
    expect(onSaved).toHaveBeenCalledWith({
      id: 'new',
      title: 'Pancakes',
      likedBy: ['m1'],
      ingredients: ['Flour', 'Eggs'],
    })
  })

  it('can save a meal with no ingredients', async () => {
    const { save, user } = setup()

    await user.type(screen.getByLabelText('Meal title'), 'Soup')
    await user.click(screen.getByRole('button', { name: 'Add meal' }))

    expect(save).toHaveBeenCalledWith({ title: 'Soup', likedBy: [], ingredients: [] })
  })

  it('ignores blank lines and extra spaces in the ingredients', async () => {
    const { save, user } = setup()

    await user.type(screen.getByLabelText('Meal title'), 'Pancakes')
    await user.type(
      screen.getByLabelText(INGREDIENTS),
      '  Flour  {Enter}{Enter}   {Enter}Eggs'
    )
    await user.click(screen.getByRole('button', { name: 'Add meal' }))

    expect(save).toHaveBeenCalledWith(
      expect.objectContaining({ ingredients: ['Flour', 'Eggs'] })
    )
  })

  it('clears the form after saving', async () => {
    const { user } = setup()

    await user.type(screen.getByLabelText('Meal title'), 'Pancakes')
    await user.click(screen.getByRole('checkbox', { name: 'Sami' }))
    await user.type(screen.getByLabelText(INGREDIENTS), 'Flour')
    await user.click(screen.getByRole('button', { name: 'Add meal' }))

    await screen.findByRole('button', { name: 'Add meal' })
    expect(screen.getByLabelText('Meal title')).toHaveValue('')
    expect(screen.getByRole('checkbox', { name: 'Sami' })).not.toBeChecked()
    expect(screen.getByLabelText(INGREDIENTS)).toHaveValue('')
  })

  it('keeps the button disabled until there is a title', async () => {
    const { user } = setup()
    const button = screen.getByRole('button', { name: 'Add meal' })

    expect(button).toBeDisabled()

    await user.type(screen.getByLabelText('Meal title'), '   ')
    expect(button).toBeDisabled()

    await user.type(screen.getByLabelText('Meal title'), 'Soup')
    expect(button).toBeEnabled()
  })

  it('keeps what was typed and shows the error when saving fails', async () => {
    const save = jest.fn().mockRejectedValue(new Error('Internal server error'))
    const { onSaved, user } = setup({ save })

    await user.type(screen.getByLabelText('Meal title'), 'Pancakes')
    await user.type(screen.getByLabelText(INGREDIENTS), 'Flour')
    await user.click(screen.getByRole('button', { name: 'Add meal' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Internal server error')
    expect(screen.getByLabelText('Meal title')).toHaveValue('Pancakes')
    expect(screen.getByLabelText(INGREDIENTS)).toHaveValue('Flour')
    expect(onSaved).not.toHaveBeenCalled()
  })

  it('has no Cancel button unless asked for one', () => {
    setup()

    expect(screen.queryByRole('button', { name: 'Cancel' })).not.toBeInTheDocument()
  })

  it('uses the given button label', () => {
    setup({ submitLabel: 'Create and add to calendar' })

    expect(
      screen.getByRole('button', { name: 'Create and add to calendar' })
    ).toBeInTheDocument()
  })
})

describe('MealForm editing a meal', () => {
  const meal: Meal = {
    id: '1',
    title: 'Tacos',
    likedBy: ['m1', 'gone'], // 'gone' is a family member who was removed
    ingredients: ['Tortillas', 'Beef'],
  }

  function setupEditing() {
    const onCancel = jest.fn()
    const result = setup({ meal, submitLabel: 'Save', onCancel })
    return { ...result, onCancel }
  }

  it('starts with the meal as it is now', () => {
    setupEditing()

    expect(screen.getByLabelText('Meal title')).toHaveValue('Tacos')
    expect(screen.getByRole('checkbox', { name: 'Sami' })).toBeChecked()
    expect(screen.getByRole('checkbox', { name: 'Alex' })).not.toBeChecked()
    expect(screen.getByLabelText(INGREDIENTS)).toHaveValue('Tortillas\nBeef')
  })

  it('saves the changes', async () => {
    const { save, onSaved, user } = setupEditing()

    const title = screen.getByLabelText('Meal title')
    await user.clear(title)
    await user.type(title, 'Fish tacos')
    await user.click(screen.getByRole('checkbox', { name: 'Sami' }))
    await user.click(screen.getByRole('checkbox', { name: 'Alex' }))
    const ingredients = screen.getByLabelText(INGREDIENTS)
    await user.clear(ingredients)
    await user.type(ingredients, 'Fish{Enter}Lime')
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(save).toHaveBeenCalledWith({
      title: 'Fish tacos',
      likedBy: ['m2'],
      ingredients: ['Fish', 'Lime'],
    })
    expect(onSaved).toHaveBeenCalledTimes(1)
  })

  it('leaves out likes from family members who no longer exist', async () => {
    const { save, user } = setupEditing()

    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(save).toHaveBeenCalledWith({
      title: 'Tacos',
      likedBy: ['m1'],
      ingredients: ['Tortillas', 'Beef'],
    })
  })

  it('can empty the ingredients', async () => {
    const { save, user } = setupEditing()

    await user.clear(screen.getByLabelText(INGREDIENTS))
    await user.click(screen.getByRole('button', { name: 'Save' }))

    expect(save).toHaveBeenCalledWith(expect.objectContaining({ ingredients: [] }))
  })

  it('keeps showing the meal after saving instead of clearing', async () => {
    const { onSaved, user } = setupEditing()

    await user.click(screen.getByRole('button', { name: 'Save' }))

    await waitFor(() => expect(onSaved).toHaveBeenCalled())
    expect(screen.getByLabelText('Meal title')).toHaveValue('Tacos')
  })

  it('cancels without saving', async () => {
    const { save, onCancel, user } = setupEditing()

    await user.type(screen.getByLabelText('Meal title'), ' changed')
    await user.click(screen.getByRole('button', { name: 'Cancel' }))

    expect(onCancel).toHaveBeenCalledTimes(1)
    expect(save).not.toHaveBeenCalled()
  })
})
