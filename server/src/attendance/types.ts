import type { PlanRange } from '../plan/types'

/** Who will be in for dinner on a day. */
export interface Attendance {
  /** The day, as YYYY-MM-DD. */
  date: string
  /** Ids of the family members who will be in. */
  memberIds: string[]
}

/** Where attendance is kept. Swap the implementation to change storage. */
export interface AttendanceStore {
  /** Days that have someone in, in date order, optionally limited to a range. */
  list(range?: PlanRange): Promise<Attendance[]>
  /**
   * Sets who is in on a day, replacing what was there.
   * An empty list clears the day, since nobody selected means nothing is known.
   */
  set(date: string, memberIds: string[]): Promise<Attendance>
}
