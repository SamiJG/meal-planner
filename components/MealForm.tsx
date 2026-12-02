import Link from 'next/link'
import { FormEvent, useState } from 'react'
import { addMeal, type Meal } from '@/lib/meals'
import type { FamilyMember } from '@/lib/members'

const MAX_TITLE_LENGTH = 100

function messageFrom(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong'
}

interface MealFormProps {
  members: FamilyMember[]
  /** True while the family members are still loading. */
  membersLoading: boolean
  /** Called once the meal is saved. The form resets before this runs. */
  onAdded: (meal: Meal) => void | Promise<void>
  submitLabel?: string
}

/** Title plus a checkbox per family member for who likes the meal. */
export default function MealForm({
  members,
  membersLoading,
  onAdded,
  submitLabel = 'Add meal',
}: MealFormProps) {
  const [title, setTitle] = useState('')
  const [likedBy, setLikedBy] = useState<string[]>([])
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
      const meal = await addMeal(title, likedBy)
      setTitle('')
      setLikedBy([])
      await onAdded(meal)
    } catch (err) {
      setError(messageFrom(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div>
        <label
          htmlFor="meal-title"
          className="block text-sm font-medium text-gray-700"
        >
          Meal title
        </label>
        <input
          id="meal-title"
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

      <button
        type="submit"
        disabled={saving || !title.trim()}
        className="rounded bg-green-600 px-4 py-2 font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
      >
        {submitLabel}
      </button>

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
    </form>
  )
}
