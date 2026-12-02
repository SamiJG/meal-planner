export interface FamilyMember {
  id: string
  name: string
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

export async function getMembers(): Promise<FamilyMember[]> {
  const res = await fetch('/api/members')
  if (!res.ok) {
    throw new Error(await readError(res, 'Could not load family members'))
  }
  return res.json()
}

export async function addMember(name: string): Promise<FamilyMember> {
  const res = await fetch('/api/members', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (!res.ok) {
    throw new Error(await readError(res, 'Could not add family member'))
  }
  return res.json()
}
