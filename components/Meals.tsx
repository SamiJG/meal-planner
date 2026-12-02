import { useEffect, useState } from 'react'
import MealForm from '@/components/MealForm'
import { getMeals, type Meal } from '@/lib/meals'
import { getMembers, type FamilyMember } from '@/lib/members'

function messageFrom(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong'
}

export default function Meals() {
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [meals, setMeals] = useState<Meal[]>([])
  const [loading, setLoading] = useState(true)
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

      <div className="mt-4">
        <MealForm
          members={members}
          membersLoading={loading}
          onAdded={(meal) => setMeals((current) => [...current, meal])}
        />
      </div>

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
