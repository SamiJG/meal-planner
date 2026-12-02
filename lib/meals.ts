export interface Meal {
  id: string
  title: string
  /** Ids of the family members who like this meal. */
  likedBy: string[]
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

export async function getMeals(): Promise<Meal[]> {
  const res = await fetch('/api/meals')
  if (!res.ok) throw new Error(await readError(res, 'Could not load meals'))
  return res.json()
}

export async function addMeal(title: string, likedBy: string[]): Promise<Meal> {
  const res = await fetch('/api/meals', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ title, likedBy }),
  })
  if (!res.ok) throw new Error(await readError(res, 'Could not add meal'))
  return res.json()
}
