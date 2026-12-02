import { useEffect, useState } from 'react'
import WhoIsIn from '@/components/WhoIsIn'
import { getAttendanceDefault, setAttendanceDefault } from '@/lib/attendanceDefault'
import { getMembers, type FamilyMember } from '@/lib/members'

function messageFrom(err: unknown): string {
  return err instanceof Error ? err.message : 'Something went wrong'
}

/** Pick who is usually in for dinner. New days start with these people ticked. */
export default function UsualAttendees() {
  const [members, setMembers] = useState<FamilyMember[]>([])
  const [memberIds, setMemberIds] = useState<string[]>([])
  const [loading, setLoading] = useState(true)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false

    Promise.all([getMembers(), getAttendanceDefault()])
      .then(([loadedMembers, loadedIds]) => {
        if (cancelled) return
        setMembers(loadedMembers)
        setMemberIds(loadedIds)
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

  // Family members can be removed later, so ids that are no longer members are skipped
  const shown = memberIds.filter((id) => members.some((member) => member.id === id))

  async function change(next: string[]) {
    const before = memberIds
    setMemberIds(next)
    setSaving(true)
    setError(null)

    try {
      setMemberIds(await setAttendanceDefault(next))
    } catch (err) {
      setMemberIds(before)
      setError(messageFrom(err))
    } finally {
      setSaving(false)
    }
  }

  if (loading || members.length === 0) {
    return error ? (
      <p role="alert" className="w-full max-w-md text-left text-sm text-red-600">
        {error}
      </p>
    ) : null
  }

  return (
    <section aria-labelledby="usual-heading" className="w-full max-w-md text-left">
      <h2 id="usual-heading" className="text-2xl font-semibold text-gray-900">
        Usually in for dinner
      </h2>
      <p className="mt-1 text-sm text-gray-600">
        When you open a day that has nobody picked, these people are ticked for you.
      </p>
      {error && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="mt-3">
        <WhoIsIn
          wording="usual"
          members={members}
          attendeeIds={shown}
          onChange={change}
          saving={saving}
        />
      </div>
    </section>
  )
}
