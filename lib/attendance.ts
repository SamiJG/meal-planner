export interface Attendance {
  /** The day, as YYYY-MM-DD. */
  date: string
  /** Ids of the family members who will be in for dinner. */
  memberIds: string[]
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

/** Days from `from` to `to` (both YYYY-MM-DD, inclusive) that have someone in. */
export async function getAttendance(from: string, to: string): Promise<Attendance[]> {
  const res = await fetch(`/api/attendance?from=${from}&to=${to}`)
  if (!res.ok) throw new Error(await readError(res, 'Could not load who is in'))
  return res.json()
}

/** Sets who is in on a day. An empty list means nobody has been picked. */
export async function setAttendance(date: string, memberIds: string[]): Promise<Attendance> {
  const res = await fetch(`/api/attendance/${encodeURIComponent(date)}`, {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ memberIds }),
  })
  if (!res.ok) throw new Error(await readError(res, 'Could not save who is in'))
  return res.json()
}
