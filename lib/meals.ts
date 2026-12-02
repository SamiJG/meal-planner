export interface Meal {
  id: string
  title: string
  /** Ids of the family members who like this meal. */
  likedBy: string[]
  /** What goes into the meal, one entry per ingredient. */
  ingredients: string[]
}

/** What the person fills in when adding or editing a meal. */
export interface MealValues {
  title: string
  likedBy: string[]
  ingredients: string[]
}

async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json()
    if (typeof body?.error === 'string') return body.error
  } catch {
    // Response wasn't JSON, use the fallback
  }
  return fallback
}

function toBody({ title, likedBy, ingredients }: MealValues): string {
  return JSON.stringify({ title, likedBy, ingredients })
}

export async function getMeals(): Promise<Meal[]> {
  const res = await fetch('/api/meals')
  if (!res.ok) throw new Error(await readError(res, 'Could not load meals'))
  return res.json()
}

export async function addMeal(values: MealValues): Promise<Meal> {
  const res = await fetch('/api/meals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: toBody(values),
  })
  if (!res.ok) throw new Error(await readError(res, 'Could not add meal'))
  return res.json()
}

export async function updateMeal(id: string, values: MealValues): Promise<Meal> {
  const res = await fetch(`/api/meals/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: toBody(values),
  })
  if (!res.ok) throw new Error(await readError(res, 'Could not save meal'))
  return res.json()
}
