import type { Meal } from '@/lib/meals'

/**
 * Puts meals that everyone who is in likes first. Nothing is hidden: the rest
 * are still listed, and with nobody picked there are no suggestions at all.
 */
export function splitSuggested(
  meals: Meal[],
  attendeeIds: string[]
): { suggested: Meal[]; others: Meal[] } {
  if (attendeeIds.length === 0) return { suggested: [], others: meals }

  const suggested = meals.filter((meal) =>
    attendeeIds.every((id) => meal.likedBy.includes(id))
  )
  return { suggested, others: meals.filter((meal) => !suggested.includes(meal)) }
}
