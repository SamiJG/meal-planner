import { useState } from 'react'
import MealForm from '@/components/MealForm'
import WhoIsIn from '@/components/WhoIsIn'
import { formatLongDate } from '@/lib/dates'
import { addMeal, type Meal } from '@/lib/meals'
import type { FamilyMember } from '@/lib/members'
import { splitSuggested } from '@/lib/suggestions'

interface AddMealPanelProps {
  date: Date
  meals: Meal[]
  members: FamilyMember[]
  membersLoading: boolean
  busy: boolean
  /** Ids of the family members in for dinner on this day. */
  attendeeIds: string[]
  /** Called with the new list when someone is ticked or unticked. */
  onAttendanceChange: (memberIds: string[]) => void
  attendanceSaving: boolean
  /** Show the who's-in tickboxes here. Leave off where they are shown elsewhere. */
  showAttendance?: boolean
  /** Add a meal that is already in the list. */
  onChoose: (mealId: string) => void
  /** A new meal was created here and should go on the calendar. */
  onCreated: (meal: Meal) => Promise<void>
  onClose: () => void
}

/** Pick an existing meal for a day, or create a new one on the spot. */
export default function AddMealPanel({
  date,
  meals,
  members,
  membersLoading,
  busy,
  attendeeIds,
  onAttendanceChange,
  attendanceSaving,
  showAttendance = true,
  onChoose,
  onCreated,
  onClose,
}: AddMealPanelProps) {
  const [mealId, setMealId] = useState('')
  const { suggested, others } = splitSuggested(meals, attendeeIds)

  const option = (meal: Meal) => (
    <option key={meal.id} value={meal.id}>
      {meal.title}
    </option>
  )

  return (
    <section
      aria-labelledby="add-meal-heading"
      className="mt-6 rounded border border-gray-200 p-4 text-left"
    >
      <div className="flex items-start justify-between gap-2">
        <h3 id="add-meal-heading" className="text-lg font-semibold text-gray-900">
          Add a meal for {formatLongDate(date)}
        </h3>
        <button
          type="button"
          onClick={onClose}
          className="rounded border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-50"
        >
          Close
        </button>
      </div>

      {showAttendance && (
        <div className="mt-4">
          <WhoIsIn
            members={members}
            attendeeIds={attendeeIds}
            onChange={onAttendanceChange}
            saving={attendanceSaving}
          />
        </div>
      )}

      {meals.length === 0 ? (
        <p className="mt-4 text-gray-600">
          You haven&apos;t added any meals yet. Create one below.
        </p>
      ) : (
        <div className="mt-4 flex items-end gap-2">
          <div className="flex-1">
            <label
              htmlFor="existing-meal"
              className="block text-sm font-medium text-gray-700"
            >
              Choose a meal
            </label>
            <select
              id="existing-meal"
              value={mealId}
              onChange={(event) => setMealId(event.target.value)}
              className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
            >
              <option value="">Select a meal…</option>
              {suggested.length > 0 ? (
                <>
                  <optgroup label="Suggested for who's in">
                    {suggested.map(option)}
                  </optgroup>
                  {others.length > 0 && (
                    <optgroup label="Other meals">{others.map(option)}</optgroup>
                  )}
                </>
              ) : (
                others.map(option)
              )}
            </select>
            {attendeeIds.length > 0 && suggested.length === 0 && (
              <p className="mt-1 text-sm text-gray-500">
                No meal is liked by everyone who&apos;s in, so every meal is listed.
              </p>
            )}
          </div>
          <button
            type="button"
            disabled={busy || !mealId}
            onClick={() => onChoose(mealId)}
            className="rounded bg-green-600 px-4 py-2 font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Add to calendar
          </button>
        </div>
      )}

      <h4 className="mt-6 text-base font-semibold text-gray-900">
        Or create a new meal
      </h4>
      <div className="mt-2">
        <MealForm
          label="Create a new meal"
          members={members}
          membersLoading={membersLoading}
          save={addMeal}
          onSaved={onCreated}
          submitLabel="Create and add to calendar"
        />
      </div>
    </section>
  )
}
