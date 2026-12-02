import { FormEvent, useEffect, useState } from 'react'
import {
  addMember,
  getMembers,
  removeMember,
  updateMember,
  type FamilyMember,
} from '@/lib/members'

const MAX_NAME_LENGTH = 50

function messageFrom(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong'
}

interface MemberItemProps {
  member: FamilyMember
  disabled: boolean
  /** Resolves to true if the rename was saved. */
  onRename: (id: string, name: string) => Promise<boolean>
  onRemove: (id: string) => Promise<void>
}

function MemberItem({ member, disabled, onRename, onRemove }: MemberItemProps) {
  const [editing, setEditing] = useState(false)
  const [draft, setDraft] = useState(member.name)

  function startEditing() {
    setDraft(member.name)
    setEditing(true)
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = draft.trim()

    // Nothing changed, so there's nothing to save
    if (name === member.name) {
      setEditing(false)
      return
    }

    if (await onRename(member.id, name)) setEditing(false)
  }

  if (editing) {
    return (
      <li className="px-3 py-2">
        <form onSubmit={handleSubmit} className="flex items-center gap-2">
          <input
            type="text"
            aria-label={`Edit name for ${member.name}`}
            value={draft}
            maxLength={MAX_NAME_LENGTH}
            autoFocus
            onChange={(event) => setDraft(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Escape') setEditing(false)
            }}
            className="min-w-0 flex-1 rounded border border-gray-300 px-2 py-1"
          />
          <button
            type="submit"
            disabled={disabled || !draft.trim()}
            className="rounded bg-green-600 px-3 py-1 text-sm font-medium text-white hover:bg-green-700 disabled:cursor-not-allowed disabled:opacity-50"
          >
            Save
          </button>
          <button
            type="button"
            onClick={() => setEditing(false)}
            className="rounded border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-50"
          >
            Cancel
          </button>
        </form>
      </li>
    )
  }

  return (
    <li className="flex items-center justify-between gap-2 px-3 py-2">
      <span>{member.name}</span>
      <div className="flex gap-2">
        <button
          type="button"
          aria-label={`Edit ${member.name}`}
          disabled={disabled}
          onClick={startEditing}
          className="rounded border border-gray-300 px-3 py-1 text-sm text-gray-700 hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Edit
        </button>
        <button
          type="button"
          aria-label={`Remove ${member.name}`}
          disabled={disabled}
          onClick={() => onRemove(member.id)}
          className="rounded border border-red-300 px-3 py-1 text-sm text-red-700 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
        >
          Remove
        </button>
      </div>
    </li>
  )
}

export default function FamilyMembers() {
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [name, setName] = useState('')
  const [loading, setLoading] = useState(true)
  // True while any request is in flight, so buttons can't be double-clicked
  const [busy, setBusy] = useState(false)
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

  async function handleAdd(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setBusy(true)
    setError(null)

    try {
      const member = await addMember(name)
      setMembers((current) => [...current, member])
      setName('')
    } catch (err) {
      setError(messageFrom(err))
    } finally {
      setBusy(false)
    }
  }

  async function handleRename(id: string, newName: string): Promise<boolean> {
    setBusy(true)
    setError(null)

    try {
      const updated = await updateMember(id, newName)
      setMembers((current) => current.map((m) => (m.id === id ? updated : m)))
      return true
    } catch (err) {
      setError(messageFrom(err))
      return false
    } finally {
      setBusy(false)
    }
  }

  async function handleRemove(id: string): Promise<void> {
    setBusy(true)
    setError(null)

    try {
      await removeMember(id)
      setMembers((current) => current.filter((m) => m.id !== id))
    } catch (err) {
      setError(messageFrom(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <section className="w-full max-w-md text-left">
      <h2 className="text-2xl font-semibold text-gray-900">Family members</h2>

      <form onSubmit={handleAdd} className="mt-4 flex items-end gap-2">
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
          disabled={busy || !name.trim()}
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
            <MemberItem
              key={member.id}
              member={member}
              disabled={busy}
              onRename={handleRename}
              onRemove={handleRemove}
            />
          ))}
        </ul>
      )}
    </section>
  )
}
