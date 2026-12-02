export interface FamilyMember {
  id: string
  name: string
}

/** Where family members are kept. Swap the implementation to change storage. */
export interface MemberStore {
  list(): Promise<FamilyMember[]>
  add(name: string): Promise<FamilyMember>
  /** Renames a member. Resolves to null if there is no member with that id. */
  update(id: string, name: string): Promise<FamilyMember | null>
  /** Removes a member. Resolves to false if there is no member with that id. */
  remove(id: string): Promise<boolean>
}
