export interface PlanEntry {
  id: string
  /** The day, as YYYY-MM-DD. */
  date: string
  mealId: string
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

/** Entries from `from` to `to` (both YYYY-MM-DD, inclusive). */
export async function getPlan(from: string, to: string): Promise<PlanEntry[]> {
  const res = await fetch(`/api/plan?from=${from}&to=${to}`)
  if (!res.ok) throw new Error(await readError(res, 'Could not load the calendar'))
  return res.json()
}

export async function addToPlan(date: string, mealId: string): Promise<PlanEntry> {
  const res = await fetch('/api/plan', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ date, mealId }),
  })
  if (!res.ok) {
    throw new Error(await readError(res, 'Could not add the meal to the calendar'))
  }
  return res.json()
}

export async function removeFromPlan(id: string): Promise<void> {
  const res = await fetch(`/api/plan/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
  if (!res.ok) {
    throw new Error(await readError(res, 'Could not remove the meal from the calendar'))
  }
}
