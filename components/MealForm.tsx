import Link from 'next/link'
import { FormEvent, useId, useState } from 'react'
import type { Meal, MealValues } from '@/lib/meals'
import type { FamilyMember } from '@/lib/members'

const MAX_TITLE_LENGTH = 100

function messageFrom(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong'
}

/** One ingredient per line. Blank lines are ignored. */
export function parseIngredients(text: string): string[] {
  return text
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
}

interface MealFormProps {
  members: FamilyMember[]
  /** True while the family members are still loading. */
  membersLoading: boolean
  /** Saves the meal and gives back what was stored. */
  save: (values: MealValues) => Promise<Meal>
  /** Called once the meal is saved. When adding, the form is cleared first. */
  onSaved: (meal: Meal) => void | Promise<void>
  /** The meal being edited. Leave out to add a new one. */
  meal?: Meal
  /** Names the form for screen readers. */
  label?: string
  submitLabel?: string
  /** Shows a Cancel button that calls this. */
  onCancel?: () => void
}

/** Title, who likes it and the ingredients. Adds a meal, or edits one if given. */
export default function MealForm({
  members,
  membersLoading,
  save,
  onSaved,
  meal,
  label,
  submitLabel = 'Add meal',
  onCancel,
}: MealFormProps) {
  const fieldId = useId()
  const [title, setTitle] = useState(meal?.title ?? '')
  // Likes from family members who have since been removed are left out
  const [likedBy, setLikedBy] = useState<string[]>(() =>
    (meal?.likedBy ?? []).filter((id) => members.some((m) => m.id === id))
  )
  const [ingredientsText, setIngredientsText] = useState(
    meal?.ingredients.join('\n') ?? ''
  )
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  function toggleLiked(memberId: string) {
    setLikedBy((current) =>
      current.includes(memberId)
        ? current.filter((id) => id !== memberId)
        : [...current, memberId]
    )
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)

    try {
      const saved = await save({
        title,
        likedBy,
        ingredients: parseIngredients(ingredientsText),
      })
      if (!meal) {
        setTitle('')
        setLikedBy([])
        setIngredientsText('')
      }
      await onSaved(saved)
    } catch (err) {
      setError(messageFrom(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} aria-label={label} className="space-y-4">
      <div>
        <label
          htmlFor={`${fieldId}-title`}
          className="block text-sm font-medium text-gray-700"
        >
          Meal title
        </label>
        <input
          id={`${fieldId}-title`}
          type="text"
          value={title}
          maxLength={MAX_TITLE_LENGTH}
          onChange={(event) => setTitle(event.target.value)}
          className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
        />
      </div>

      <fieldset>
        <legend className="text-sm font-medium text-gray-700">
          Who likes it?
        </legend>
        {membersLoading ? (
          <p className="mt-2 text-gray-500">Loading…</p>
        ) : members.length === 0 ? (
          <p className="mt-2 text-gray-500">
            No family members yet.{' '}
            <Link href="/family" className="text-green-700 underline">
              Add some on the Family page
            </Link>
            .
          </p>
        ) : (
          <div className="mt-2 space-y-1">
            {members.map((member) => (
              <label key={member.id} className="flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={likedBy.includes(member.id)}
                  onChange={() => toggleLiked(member.id)}
                />
                {member.name}
              </label>
            ))}
          </div>
        )}
      </fieldset>

      <div>
        <label
          htmlFor={`${fieldId}-ingredients`}
          className="block text-sm font-medium text-gray-700"
        >
          Ingredients (one per line)
        </label>
        <textarea
          id={`${fieldId}-ingredients`}
          rows={4}
          value={ingredientsText}
          onChange={(event) => setIngredientsText(event.target.value)}
          className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
        />
      </div>

      <div className="flex gap-2">
        <button
          type="submit"
          disabled={saving || !title.trim()}
          className="rounded bg-green-600 px-4 py-2 font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {submitLabel}
        </button>
        {onCancel && (
          <button
            type="button"
            onClick={onCancel}
            className="rounded border border-gray-300 px-4 py-2 text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
        )}
      </div>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </form>
  )
}
