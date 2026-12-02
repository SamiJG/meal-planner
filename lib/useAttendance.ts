import { useEffect, useMemo, useState } from 'react'
import { getAttendance, setAttendance, type Attendance } from '@/lib/attendance'
import { getAttendanceDefault } from '@/lib/attendanceDefault'

/** Who is in for dinner on each day from `from` to `to` (YYYY-MM-DD). */
export function useAttendance(from: string, to: string) {
  const [days, setDays] = useState<Attendance[]>([])
  const [loadError, setLoadError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [usual, setUsual] = useState<string[]>([])

  // Who is usually in. It only saves time, so if it can't be loaded there are no defaults.
  useEffect(() => {
    let cancelled = false
    getAttendanceDefault()
      .then((ids) => {
        if (!cancelled) setUsual(ids)
      })
      .catch(() => undefined)
    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    getAttendance(from, to)
      .then((loaded) => {
        if (cancelled) return
        setDays(loaded)
        setLoadError(null)
      })
      .catch((err) => {
        if (!cancelled) {
          setLoadError(err instanceof Error ? err.message : 'Something went wrong')
        }
      })

    return () => {
      cancelled = true
    }
  }, [from, to])

  const byDate = useMemo(
    () => new Map(days.map((day): [string, string[]] => [day.date, day.memberIds])),
    [days]
  )

  function replaceDay(current: Attendance[], date: string, memberIds: string[]): Attendance[] {
    return [
      ...current.filter((day) => day.date !== date),
      ...(memberIds.length > 0 ? [{ date, memberIds }] : []),
    ]
  }

  /**
   * Saves who is in on a day. The change shows straight away, and is put back
   * the way it was if saving fails (in which case this rejects).
   */
  async function setIn(date: string, memberIds: string[]): Promise<void> {
    const before = byDate.get(date) ?? []
    setDays((current) => replaceDay(current, date, memberIds))
    setSaving(true)
    try {
      const saved = await setAttendance(date, memberIds)
      setDays((current) => replaceDay(current, saved.date, saved.memberIds))
    } catch (err) {
      setDays((current) => replaceDay(current, date, before))
      throw err
    } finally {
      setSaving(false)
    }
  }

  /**
   * On a day with nobody picked, ticks the people who are usually in (the ones
   * that are still family members). Days that already have people are left alone.
   */
  async function applyUsual(date: string, memberIds: string[]): Promise<void> {
    if (byDate.has(date)) return
    const people = usual.filter((id) => memberIds.includes(id))
    if (people.length > 0) await setIn(date, people)
  }

  return { byDate, loadError, saving, setIn, applyUsual }
}
