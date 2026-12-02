import { useEffect, useMemo, useState } from 'react'
import AddMealPanel from '@/components/AddMealPanel'
import WhoIsIn from '@/components/WhoIsIn'
import {
  formatDayMonth,
  formatLongDate,
  formatWeekRange,
  toDateKey,
  WEEKDAY_NAMES,
  weekDays,
} from '@/lib/dates'
import { getMeals, type Meal } from '@/lib/meals'
import { useAttendance } from '@/lib/useAttendance'
import { getMembers, type FamilyMember } from '@/lib/members'
import { addToPlan, getPlan, removeFromPlan, type PlanEntry } from '@/lib/plan'

function messageFrom(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong'
}

function MenuView({ today }: { today: Date }) {
  // 0 is this week, 1 is next week
  const [weekOffset, setWeekOffset] = useState<0 | 1>(0)
  const days = useMemo(
    () =>
      weekDays(
        new Date(today.getFullYear(), today.getMonth(), today.getDate() + weekOffset * 7)
      ),
    [today, weekOffset]
  )
  const from = toDateKey(days[0])
  const to = toDateKey(days[6])
  const todayKey = toDateKey(today)

  const attendance = useAttendance(from, to)
  const [meals, setMeals] = useState<Meal[]>([])
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [entries, setEntries] = useState<PlanEntry[]>([])
  const [baseLoading, setBaseLoading] = useState(true)
  const [planLoading, setPlanLoading] = useState(true)
  const loading = baseLoading || planLoading
  const [editingKey, setEditingKey] = useState<string | null>(null)
  // The day whose add-a-meal panel is open. It can only be open on the day being edited.
  const [addingKey, setAddingKey] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    Promise.all([getMeals(), getMembers()])
      .then(([loadedMeals, loadedMembers]) => {
        if (cancelled) return
        setMeals(loadedMeals)
        setMembers(loadedMembers)
      })
      .catch((err) => {
        if (!cancelled) setError(messageFrom(err))
      })
      .finally(() => {
        if (!cancelled) setBaseLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false
    setPlanLoading(true)

    getPlan(from, to)
      .then((loaded) => {
        if (!cancelled) setEntries(loaded)
      })
      .catch((err) => {
        if (!cancelled) setError(messageFrom(err))
      })
      .finally(() => {
        if (!cancelled) setPlanLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [from, to])

  function showWeek(offset: 0 | 1) {
    setWeekOffset(offset)
    setEditingKey(null)
    setAddingKey(null)
    setError(null)
  }

  const mealsById = useMemo(
    () => new Map(meals.map((meal): [string, Meal] => [meal.id, meal])),
    [meals]
  )

  const memberNames = useMemo(
    () => new Map(members.map((member): [string, string] => [member.id, member.name])),
    [members]
  )
  // Family members can be removed later, so ids that are no longer members are skipped
  function whoIsIn(key: string): string[] {
    return (attendance.byDate.get(key) ?? []).filter((id) => memberNames.has(id))
  }

  async function applyUsual(date: Date) {
    try {
      await attendance.applyUsual(
        toDateKey(date),
        members.map((member) => member.id)
      )
    } catch (err) {
      setError(messageFrom(err))
    }
  }

  async function changeAttendance(date: Date, memberIds: string[]) {
    setError(null)
    try {
      await attendance.setIn(toDateKey(date), memberIds)
    } catch (err) {
      setError(messageFrom(err))
    }
  }

  async function addExisting(date: Date, mealId: string) {
    setBusy(true)
    setError(null)

    try {
      const entry = await addToPlan(toDateKey(date), mealId)
      setEntries((current) => [...current, entry])
      setAddingKey(null)
    } catch (err) {
      setError(messageFrom(err))
    } finally {
      setBusy(false)
    }
  }

  async function addCreated(date: Date, meal: Meal) {
    // The meal is already saved, so it joins the list even if planning it fails
    setMeals((current) => [...current, meal])
    setError(null)

    try {
      const entry = await addToPlan(toDateKey(date), meal.id)
      setEntries((current) => [...current, entry])
      setAddingKey(null)
    } catch (err) {
      setError(
        `The meal was saved, but could not be added to this day: ${messageFrom(err)}`
      )
    }
  }

  async function removeEntry(entry: PlanEntry) {
    setBusy(true)
    setError(null)

    try {
      await removeFromPlan(entry.id)
      setEntries((current) => current.filter((e) => e.id !== entry.id))
    } catch (err) {
      setError(messageFrom(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section aria-labelledby="week-heading" className="w-full max-w-xl">
      <div className="text-center">
        <h2
          id="week-heading"
          className="font-serif text-3xl tracking-wide text-gray-900"
        >
          {weekOffset === 0 ? 'This week' : 'Next week'}
        </h2>
        <p className="mt-1 font-serif italic text-gray-600">
          {formatWeekRange(days)}
        </p>
        <div className="mt-3">
          {weekOffset === 0 ? (
            <button
              type="button"
              onClick={() => showWeek(1)}
              className="rounded border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-50"
            >
              Next week ›
            </button>
          ) : (
            <button
              type="button"
              onClick={() => showWeek(0)}
              className="rounded border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-50"
            >
              ‹ This week
            </button>
          )}
        </div>
      </div>

      {(error ?? attendance.loadError) && (
        <p role="alert" className="mt-4 text-center text-sm text-red-600">
          {error ?? attendance.loadError}
        </p>
      )}

      {loading ? (
        <p className="mt-8 text-center text-gray-500">Loading…</p>
      ) : (
        <ol className="mt-8 divide-y divide-gray-300 border-y border-gray-300">
          {days.map((day, index) => {
            const key = toDateKey(day)
            const editing = key === editingKey
            const dayEntries = entries.filter((entry) => entry.date === key)
            const isToday = key === todayKey

            return (
              <li key={key} className="py-5">
                <div className="flex items-baseline justify-between gap-2">
                  <h3
                    className={`font-serif text-xl tracking-wide ${
                      isToday ? 'text-green-700' : 'text-gray-900'
                    }`}
                  >
                    {WEEKDAY_NAMES[index]}
                    <span
                      aria-current={isToday ? 'date' : undefined}
                      className="ml-2 text-base font-normal italic text-gray-500"
                    >
                      {formatDayMonth(day)}
                    </span>
                  </h3>
                  <button
                    type="button"
                    aria-label={`Edit ${formatLongDate(day)}`}
                    aria-expanded={editing}
                    onClick={() => {
                      setEditingKey(editing ? null : key)
                      setAddingKey(null)
                      if (!editing) void applyUsual(day)
                    }}
                    className="rounded border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-50"
                  >
                    {editing ? 'Done' : 'Edit'}
                  </button>
                </div>

                {editing && (
                  <div className="mt-3">
                    <WhoIsIn
                      members={members}
                      attendeeIds={whoIsIn(key)}
                      onChange={(ids) => changeAttendance(day, ids)}
                      saving={attendance.saving}
                    />
                  </div>
                )}

                {!editing && whoIsIn(key).length > 0 && (
                  <p className="mt-1 font-serif text-sm italic text-gray-600">
                    In for dinner: {whoIsIn(key).map((id) => memberNames.get(id)).join(', ')}
                  </p>
                )}

                {dayEntries.length === 0 ? (
                  <p className="mt-2 text-center font-serif italic text-gray-400">
                    Nothing planned
                  </p>
                ) : (
                  <ul className="mt-3 space-y-3 text-center">
                    {dayEntries.map((entry) => {
                      const meal = mealsById.get(entry.mealId)
                      const title = meal?.title ?? 'Unknown meal'
                      return (
                        <li key={entry.id}>
                          <p className="font-serif text-lg text-gray-900">
                            {title}
                            {editing && (
                              <button
                                type="button"
                                aria-label={`Remove ${title} on ${formatLongDate(day)}`}
                                disabled={busy}
                                onClick={() => removeEntry(entry)}
                                className="ml-2 text-gray-500 hover:text-red-700 disabled:opacity-50"
                              >
                                ×
                              </button>
                            )}
                          </p>
                          {meal && meal.ingredients.length > 0 && (
                            <p className="font-serif text-sm italic text-gray-600">
                              {meal.ingredients.join(' · ')}
                            </p>
                          )}
                        </li>
                      )
                    })}
                  </ul>
                )}

                {editing && addingKey !== key && (
                  <div className="mt-4 text-center">
                    <button
                      type="button"
                      aria-label={`Add a meal on ${formatLongDate(day)}`}
                      onClick={() => setAddingKey(key)}
                      className="rounded border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-50"
                    >
                      Add a meal
                    </button>
                  </div>
                )}

                {editing && addingKey === key && (
                  <AddMealPanel
                    key={key}
                    date={day}
                    meals={meals}
                    members={members}
                    membersLoading={baseLoading}
                    busy={busy}
                    attendeeIds={whoIsIn(key)}
                    onAttendanceChange={(ids) => changeAttendance(day, ids)}
                    attendanceSaving={attendance.saving}
                    showAttendance={false}
                    onChoose={(mealId) => addExisting(day, mealId)}
                    onCreated={(meal) => addCreated(day, meal)}
                    onClose={() => setAddingKey(null)}
                  />
                )}
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}

interface WeekMenuProps {
  /** Pretend it is this day. Used by tests; the real date is used otherwise. */
  initialDate?: Date
}

/** This week, Monday to Sunday, laid out like a menu. */
export default function WeekMenu({ initialDate }: WeekMenuProps) {
  const [today, setToday] = useState<Date | null>(initialDate ?? null)

  // Read the clock after mounting, so the server and the browser agree on the HTML
  useEffect(() => {
    setToday((current) => current ?? new Date())
  }, [])

  if (!today) return <p className="text-gray-500">Loading…</p>

  return <MenuView today={today} />
}
