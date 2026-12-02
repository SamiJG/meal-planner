import type { FamilyMember } from '@/lib/members'

interface WhoIsInProps {
  members: FamilyMember[]
  attendeeIds: string[]
  /** Called with the new list when someone is ticked or unticked. */
  onChange: (memberIds: string[]) => void
  saving: boolean
  /** What the heading and each tickbox say. */
  wording?: 'day' | 'usual'
}

/** Tickboxes for who will be in for dinner. No meal needs to be chosen. */
const WORDING = {
  day: { legend: "Who's in for dinner?", suffix: 'is in for dinner' },
  usual: { legend: 'Usually in for dinner', suffix: 'is usually in for dinner' },
} as const

export default function WhoIsIn({
  members,
  attendeeIds,
  onChange,
  saving,
  wording = 'day',
}: WhoIsInProps) {
  if (members.length === 0) return null

  function toggle(memberId: string) {
    onChange(
      attendeeIds.includes(memberId)
        ? attendeeIds.filter((id) => id !== memberId)
        : [...attendeeIds, memberId]
    )
  }

  return (
    <fieldset disabled={saving}>
      <legend className="text-sm font-medium text-gray-700">
        {WORDING[wording].legend}
      </legend>
      <div className="mt-1 flex flex-wrap gap-x-4 gap-y-1">
        {members.map((member) => (
          <label key={member.id} className="flex items-center gap-1 text-gray-800">
            <input
              type="checkbox"
              aria-label={`${member.name} ${WORDING[wording].suffix}`}
              checked={attendeeIds.includes(member.id)}
              onChange={() => toggle(member.id)}
            />
            {member.name}
          </label>
        ))}
      </div>
    </fieldset>
  )
}
