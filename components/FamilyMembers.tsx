import { FormEvent, useEffect, useState } from 'react'
import { addMember, getMembers, type FamilyMember } from '@/lib/members'

const MAX_NAME_LENGTH = 50

function messageFrom(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong'
}

export default function FamilyMembers() {
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    getMembers()
      .then((loaded) => {
        if (!cancelled) setMembers(loaded)
      })
      .catch((err) => {
        if (!cancelled) setError(messageFrom(err))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [])

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSaving(true)
    setError(null)

    try {
      const member = await addMember(name)
      setMembers((current) => [...current, member])
      setName('')
    } catch (err) {
      setError(messageFrom(err))
    } finally {
      setSaving(false)
    }
  }

  return (
    <section className="w-full max-w-md text-left">
      <h2 className="text-2xl font-semibold text-gray-900">Family members</h2>

      <form onSubmit={handleSubmit} className="mt-4 flex items-end gap-2">
        <div className="flex-1">
          <label
            htmlFor="member-name"
            className="block text-sm font-medium text-gray-700"
          >
            Name
          </label>
          <input
            id="member-name"
            type="text"
            value={name}
            maxLength={MAX_NAME_LENGTH}
            onChange={(event) => setName(event.target.value)}
            className="mt-1 w-full rounded border border-gray-300 px-3 py-2"
          />
        </div>
        <button
          type="submit"
          disabled={saving || !name.trim()}
          className="rounded bg-green-600 px-4 py-2 font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Add member
        </button>
      </form>

      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}

      {loading ? (
        <p className="mt-4 text-gray-500">Loading…</p>
      ) : members.length === 0 ? (
        <p className="mt-4 text-gray-500">No family members yet.</p>
      ) : (
        <ul className="mt-4 divide-y divide-gray-200 rounded border border-gray-200">
          {members.map((member) => (
            <li key={member.id} className="px-3 py-2">
              {member.name}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
