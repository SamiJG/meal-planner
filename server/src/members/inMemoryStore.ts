import { randomUUID } from 'crypto'
import type { FamilyMember, MemberStore } from './types'

/** Non-persistent store, used as the default in tests. */
export class InMemoryMemberStore implements MemberStore {
  private members: FamilyMember[] = []

  async list(): Promise<FamilyMember[]> {
    return [...this.members]
  }

  async add(name: string): Promise<FamilyMember> {
    const member = { id: randomUUID(), name }
    this.members.push(member)
    return member
  }
}
