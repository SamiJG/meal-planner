async function readError(res: Response, fallback: string): Promise<string> {
  try {
    const body = await res.json()
    if (typeof body?.error === 'string') return body.error
  } catch {
    // Response wasn't JSON, use the fallback
  }
  return fallback
}

function memberIdsFrom(body: unknown): string[] {
  const ids = (body as { memberIds?: unknown } | null)?.memberIds
  return Array.isArray(ids) ? ids.filter((id): id is string => typeof id === 'string') : []
}

/** Ids of the family members who are usually in for dinner. */
export async function getAttendanceDefault(): Promise<string[]> {
  const res = await fetch('/api/attendance-default')
  if (!res.ok) throw new Error(await readError(res, 'Could not load who is usually in'))
  return memberIdsFrom(await res.json())
}

/** Sets who is usually in for dinner. New days start with these people ticked. */
export async function setAttendanceDefault(memberIds: string[]): Promise<string[]> {
  const res = await fetch('/api/attendance-default', {
    method: 'PUT',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ memberIds }),
  })
  if (!res.ok) throw new Error(await readError(res, 'Could not save who is usually in'))
  return memberIdsFrom(await res.json())
}
