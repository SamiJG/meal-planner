import { randomUUID } from 'crypto'
import { promises as fs } from 'fs'
import path from 'path'
import { filterByRange } from './range'
import type { NewPlanEntry, PlanEntry, PlanRange, PlanStore } from './types'

/**
 * Keeps the calendar in a single JSON file.
 * Operations run one at a time so concurrent requests can't overwrite each other.
 */
export class JsonFilePlanStore implements PlanStore {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly filePath: string) {}

  list(range: PlanRange = {}): Promise<PlanEntry[]> {
    return this.enqueue(async () => filterByRange(await this.read(), range))
  }

  add({ date, mealId }: NewPlanEntry): Promise<PlanEntry> {
    return this.enqueue(async () => {
      const entries = await this.read()
      const entry = { id: randomUUID(), date, mealId }
      entries.push(entry)
      await this.write(entries)
      return entry
    })
  }

  remove(id: string): Promise<boolean> {
    return this.enqueue(async () => {
      const entries = await this.read()
      const remaining = entries.filter((entry) => entry.id !== id)
      if (remaining.length === entries.length) return false

      await this.write(remaining)
      return true
    })
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task)
    // Keep the queue alive even if this task fails
    this.queue = result.catch(() => undefined)
    return result
  }

  private async read(): Promise<PlanEntry[]> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8')
      return JSON.parse(raw) as PlanEntry[]
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw err
    }
  }

  private async write(entries: PlanEntry[]): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true })
    // Write to a temp file then rename, so a crash can't leave half a file
    const tmpPath = `${this.filePath}.tmp`
    await fs.writeFile(tmpPath, JSON.stringify(entries, null, 2))
    await fs.rename(tmpPath, this.filePath)
  }
}
