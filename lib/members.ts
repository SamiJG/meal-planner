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

export async function updateMember(
  id: string,
  name: string
): Promise<FamilyMember> {
  const res = await fetch(`/api/members/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ name }),
  })
  if (!res.ok) {
    throw new Error(await readError(res, 'Could not update family member'))
  }
  return res.json()
}

export async function removeMember(id: string): Promise<void> {
  const res = await fetch(`/api/members/${encodeURIComponent(id)}`, {
    method: 'DELETE',
  })
  if (!res.ok) {
    throw new Error(await readError(res, 'Could not remove family member'))
  }
}
