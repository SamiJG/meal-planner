import { randomUUID } from 'crypto'
import type { FamilyMember, MemberStore } from './types'

/** Non-persistent store, used as the default in tests. */
export class InMemoryMemberStore implements MemberStore {
  private members: FamilyMember[] = []

  async list(): Promise<FamilyMember[]> {
    return this.members.map((member) => ({ ...member }))
  }

  async add(name: string): Promise<FamilyMember> {
    const member = { id: randomUUID(), name }
    this.members.push(member)
    return { ...member }
  }

  async update(id: string, name: string): Promise<FamilyMember | null> {
    const member = this.members.find((m) => m.id === id)
    if (!member) return null

    member.name = name
    return { ...member }
  }

  async remove(id: string): Promise<boolean> {
    const before = this.members.length
    this.members = this.members.filter((m) => m.id !== id)
    return this.members.length < before
  }
}
