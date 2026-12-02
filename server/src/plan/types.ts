/** A meal planned for a day on the calendar. */
export interface PlanEntry {
  id: string
  /** The day, as YYYY-MM-DD. */
  date: string
  mealId: string
}

export interface NewPlanEntry {
  date: string
  mealId: string
}

/** Inclusive date bounds as YYYY-MM-DD. Leave one out to leave that side open. */
export interface PlanRange {
  from?: string
  to?: string
}

/** Where the calendar is kept. Swap the implementation to change storage. */
export interface PlanStore {
  /** Entries in date order, optionally limited to a range. */
  list(range?: PlanRange): Promise<PlanEntry[]>
  add(entry: NewPlanEntry): Promise<PlanEntry>
  /** Removes an entry. Resolves to false if there is no entry with that id. */
  remove(id: string): Promise<boolean>
}
