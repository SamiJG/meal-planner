import type { PlanRange } from '../plan/types'
import { filterByDate } from './range'
import type { Attendance, AttendanceStore } from './types'

/** Non-persistent store, used as the default in tests. */
export class InMemoryAttendanceStore implements AttendanceStore {
  private days = new Map<string, string[]>()

  async list(range: PlanRange = {}): Promise<Attendance[]> {
    const all = [...this.days].map(([date, memberIds]) => ({ date, memberIds: [...memberIds] }))
    return filterByDate(all, range)
  }

  async set(date: string, memberIds: string[]): Promise<Attendance> {
    if (memberIds.length === 0) this.days.delete(date)
    else this.days.set(date, [...memberIds])
    return { date, memberIds: [...memberIds] }
  }
}
