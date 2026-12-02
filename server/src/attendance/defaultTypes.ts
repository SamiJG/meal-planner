/** Who is usually in for dinner. New days start with these people ticked. */
export interface AttendanceDefaultStore {
  /** Ids of the family members who are usually in. Empty if none were chosen. */
  get(): Promise<string[]>
  /** Replaces the list of people who are usually in. */
  set(memberIds: string[]): Promise<string[]>
}
