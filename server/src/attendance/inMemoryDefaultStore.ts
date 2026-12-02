import type { AttendanceDefaultStore } from './defaultTypes'

/** Non-persistent store, used as the default in tests. */
export class InMemoryAttendanceDefaultStore implements AttendanceDefaultStore {
  private memberIds: string[] = []

  async get(): Promise<string[]> {
    return [...this.memberIds]
  }

  async set(memberIds: string[]): Promise<string[]> {
    this.memberIds = [...memberIds]
    return [...this.memberIds]
  }
}
