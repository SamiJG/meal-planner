import { useEffect, useMemo, useState } from 'react'
import AddMealPanel from '@/components/AddMealPanel'
import {
  addMonths,
  formatLongDate,
  formatMonth,
  monthGrid,
  toDateKey,
  WEEKDAY_NAMES,
} from '@/lib/dates'
import { getMeals, type Meal } from '@/lib/meals'
import { useAttendance } from '@/lib/useAttendance'
import { getMembers, type FamilyMember } from '@/lib/members'
import {
  addToPlan,
  getPlan,
  removeFromPlan,
  type PlanEntry,
} from '@/lib/plan'

function messageFrom(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong'
}

function CalendarView({ today }: { today: Date }) {
  const [view, setView] = useState(() => ({
    year: today.getFullYear(),
    month: today.getMonth(),
  }))
  const [meals, setMeals] = useState<Meal[]>([])
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [entries, setEntries] = useState<PlanEntry[]>([])
  const [baseLoading, setBaseLoading] = useState(true)
  const [selected, setSelected] = useState<Date | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const weeks = useMemo(
    () => monthGrid(view.year, view.month),
    [view.year, view.month]
  )
  // The grid shows a few days either side of the month, so load those too
  const from = toDateKey(weeks[0][0])
  const to = toDateKey(weeks[weeks.length - 1][6])
  const todayKey = toDateKey(today)
  const attendance = useAttendance(from, to)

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

    getPlan(from, to)
      .then((loaded) => {
        if (!cancelled) setEntries(loaded)
      })
      .catch((err) => {
        if (!cancelled) setError(messageFrom(err))
      })

    return () => {
      cancelled = true
    }
  }, [from, to])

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

  const mealsById = useMemo(
    () => new Map(meals.map((meal): [string, Meal] => [meal.id, meal])),
    [meals]
  )
  const entriesByDate = useMemo(() => {
    const byDate = new Map<string, PlanEntry[]>()
    for (const entry of entries) {
      byDate.set(entry.date, [...(byDate.get(entry.date) ?? []), entry])
    }
    return byDate
  }, [entries])

  function goToMonth(delta: number) {
    setView((current) => addMonths(current.year, current.month, delta))
    setSelected(null)
  }

  function goToToday() {
    setView({ year: today.getFullYear(), month: today.getMonth() })
    setSelected(null)
  }

  async function addExisting(date: Date, mealId: string) {
    setBusy(true)
    setError(null)

    try {
      const entry = await addToPlan(toDateKey(date), mealId)
      setEntries((current) => [...current, entry])
      setSelected(null)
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
      setSelected(null)
    } catch (err) {
      setError(
        `The meal was saved, but could not be added to the calendar: ${messageFrom(err)}`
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

  const selectedKey = selected ? toDateKey(selected) : null

  return (
    <section aria-labelledby="calendar-heading" className="w-full">
      <div className="flex items-center justify-between gap-2">
        <h2
          id="calendar-heading"
          className="text-2xl font-semibold text-gray-900"
        >
          {formatMonth(view.year, view.month)}
        </h2>
        <div className="flex gap-2">
          <button
            type="button"
            aria-label="Previous month"
            onClick={() => goToMonth(-1)}
            className="rounded border border-gray-300 px-3 py-1 text-gray-700 hover:bg-gray-50"
          >
            ‹
          </button>
          <button
            type="button"
            onClick={goToToday}
            className="rounded border border-gray-300 px-3 py-1 text-gray-700 hover:bg-gray-50"
          >
            Today
          </button>
          <button
            type="button"
            aria-label="Next month"
            onClick={() => goToMonth(1)}
            className="rounded border border-gray-300 px-3 py-1 text-gray-700 hover:bg-gray-50"
          >
            ›
          </button>
        </div>
      </div>

      {(error ?? attendance.loadError) && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error ?? attendance.loadError}
        </p>
      )}

      <div className="mt-4 overflow-x-auto">
        <table className="w-full min-w-[42rem] table-fixed border-collapse">
          <thead>
            <tr>
              {WEEKDAY_NAMES.map((name) => (
                <th
                  key={name}
                  scope="col"
                  className="border border-gray-200 bg-gray-50 px-2 py-1 text-sm font-medium text-gray-700"
                >
                  {name.slice(0, 3)}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {weeks.map((week) => (
              <tr key={toDateKey(week[0])}>
                {week.map((day) => {
                  const key = toDateKey(day)
                  const inMonth = day.getMonth() === view.month
                  const dayEntries = entriesByDate.get(key) ?? []

                  return (
                    <td
                      key={key}
                      className={`h-28 border p-1 align-top ${
                        key === selectedKey
                          ? 'border-green-600 ring-1 ring-green-600'
                          : 'border-gray-200'
                      } ${inMonth ? 'bg-white' : 'bg-gray-50 text-gray-400'}`}
                    >
                      <div className="flex items-start justify-between">
                        <span
                          aria-current={key === todayKey ? 'date' : undefined}
                          className={
                            key === todayKey
                              ? 'rounded-full bg-green-600 px-1.5 text-sm font-semibold text-white'
                              : 'px-1.5 text-sm'
                          }
                        >
                          {day.getDate()}
                        </span>
                        <button
                          type="button"
                          aria-label={`Add meal on ${formatLongDate(day)}`}
                          onClick={() => {
                            setSelected(day)
                            void applyUsual(day)
                          }}
                          className="rounded px-1.5 text-gray-600 hover:bg-gray-100"
                        >
                          +
                        </button>
                      </div>
                      {whoIsIn(key).length > 0 && (
                        <p className="mt-1 break-words text-xs italic text-gray-600">
                          In: {whoIsIn(key).map((id) => memberNames.get(id)).join(', ')}
                        </p>
                      )}
                      <ul className="mt-1 space-y-1">
                        {dayEntries.map((entry) => {
                          const title =
                            mealsById.get(entry.mealId)?.title ?? 'Unknown meal'
                          return (
                            <li
                              key={entry.id}
                              className="flex items-start justify-between gap-1 rounded bg-green-50 px-1 text-xs text-green-900"
                            >
                              <span className="break-words">{title}</span>
                              <button
                                type="button"
                                aria-label={`Remove ${title} on ${formatLongDate(day)}`}
                                disabled={busy}
                                onClick={() => removeEntry(entry)}
                                className="text-green-900 hover:text-red-700 disabled:opacity-50"
                              >
                                ×
                              </button>
                            </li>
                          )
                        })}
                      </ul>
                    </td>
                  )
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selected && (
        <AddMealPanel
          key={toDateKey(selected)}
          date={selected}
          meals={meals}
          members={members}
          membersLoading={baseLoading}
          busy={busy}
          attendeeIds={whoIsIn(selectedKey ?? '')}
          onAttendanceChange={(ids) => changeAttendance(selected, ids)}
          attendanceSaving={attendance.saving}
          onChoose={(mealId) => addExisting(selected, mealId)}
          onCreated={(meal) => addCreated(selected, meal)}
          onClose={() => setSelected(null)}
        />
      )}
    </section>
  )
}

interface CalendarProps {
  /** Pretend it is this day. Used by tests; the real date is used otherwise. */
  initialDate?: Date
}

/** A month calendar of planned meals. */
export default function Calendar({ initialDate }: CalendarProps) {
  const [today, setToday] = useState<Date | null>(initialDate ?? null)

  // Read the clock after mounting, so the server and the browser agree on the HTML
  useEffect(() => {
    setToday((current) => current ?? new Date())
  }, [])

  if (!today) return <p className="text-gray-500">Loading…</p>

  return <CalendarView today={today} />
}
