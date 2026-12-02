export interface FamilyMember {
  id: string
  name: string
}

/** Where family members are kept. Swap the implementation to change storage. */
export interface MemberStore {
  list(): Promise<FamilyMember[]>
  add(name: string): Promise<FamilyMember>
}
