import Link from 'next/link'
import { FormEvent, useEffect, useState } from 'react'
import { addMeal, getMeals, type Meal } from '@/lib/meals'
import { getMembers, type FamilyMember } from '@/lib/members'

const MAX_TITLE_LENGTH = 100

function messageFrom(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong'
}

export default function Meals() {
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [meals, setMeals] = useState<Meal[]>([])
  const [title, setTitle] = useState('')
  const [likedBy, setLikedBy] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    Promise.all([getMembers(), getMeals()])
      .then(([loadedMembers, loadedMeals]) => {
        if (cancelled) return
        setMembers(loadedMembers)
        setMeals(loadedMeals)
      })
      .catch((err) => {
        if (!cancelled) setError(messageFrom(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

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
      setMeals((current) => [...current, meal])
      setTitle('')
      setLikedBy([])
    } catch (err) {
      setError(messageFrom(err))
    } finally {
      setSaving(false)
    }
  }

  // Members can be removed after a meal was saved, so unknown ids are skipped
  const namesById = new Map(
    members.map((member): [string, string] => [member.id, member.name])
  )
  function likedByNames(meal: Meal): string[] {
    return meal.likedBy.flatMap((id) => {
      const name = namesById.get(id)
      return name ? [name] : []
    })
  }

  return (
    <section className="w-full max-w-md text-left">
      <h2 className="text-2xl font-semibold text-gray-900">Add a meal</h2>

      <form onSubmit={handleSubmit} className="mt-4 space-y-4">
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
          {loading ? (
            <p className="mt-2 text-gray-500">Loading…</p>
          ) : members.length === 0 ? (
            <p className="mt-2 text-gray-500">
              No family members yet.{' '}
              <Link href="/" className="text-green-700 underline">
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
          Add meal
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}

      <h2 className="mt-8 text-2xl font-semibold text-gray-900">Meals</h2>
      {loading ? (
        <p className="mt-2 text-gray-500">Loading…</p>
      ) : meals.length === 0 ? (
        <p className="mt-2 text-gray-500">No meals yet.</p>
      ) : (
        <ul className="mt-2 divide-y divide-gray-200 rounded border border-gray-200">
          {meals.map((meal) => {
            const names = likedByNames(meal)
            return (
              <li key={meal.id} className="px-3 py-2">
                <p className="font-medium">{meal.title}</p>
                <p className="text-sm text-gray-600">
                  {names.length > 0
                    ? `Liked by ${names.join(', ')}`
                    : 'Nobody has been marked as liking this yet'}
                </p>
              </li>
            )
          })}
        </ul>
      )}
    </section>
  )
}
