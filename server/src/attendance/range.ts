import type { PlanRange } from '../plan/types'
import type { Attendance } from './types'

/** Keeps the days inside the range (ends included) and puts them in date order. */
export function filterByDate(
  days: Attendance[],
  { from, to }: PlanRange = {}
): Attendance[] {
  return days
    .filter((day) => (!from || day.date >= from) && (!to || day.date <= to))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}
