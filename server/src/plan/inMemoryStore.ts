import { randomUUID } from 'crypto'
import { filterByRange } from './range'
import type { NewPlanEntry, PlanEntry, PlanRange, PlanStore } from './types'

/** Non-persistent store, used as the default in tests. */
export class InMemoryPlanStore implements PlanStore {
  private entries: PlanEntry[] = []

  async list(range: PlanRange = {}): Promise<PlanEntry[]> {
    return filterByRange(this.entries, range).map((entry) => ({ ...entry }))
  }

  async add({ date, mealId }: NewPlanEntry): Promise<PlanEntry> {
    const entry = { id: randomUUID(), date, mealId }
    this.entries.push(entry)
    return { ...entry }
  }

  async remove(id: string): Promise<boolean> {
    const before = this.entries.length
    this.entries = this.entries.filter((entry) => entry.id !== id)
    return this.entries.length < before
  }
}
