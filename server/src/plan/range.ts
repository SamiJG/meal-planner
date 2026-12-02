import type { PlanEntry, PlanRange } from './types'

/**
 * Keeps entries inside the range and puts them in date order.
 * Entries on the same day stay in the order they were added.
 */
export function filterByRange(
  entries: PlanEntry[],
  { from, to }: PlanRange = {}
): PlanEntry[] {
  return entries
    .filter((entry) => (!from || entry.date >= from) && (!to || entry.date <= to))
    .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))
}
