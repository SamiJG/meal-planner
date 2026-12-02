import { promises as fs } from 'fs'
import path from 'path'
import type { PlanRange } from '../plan/types'
import { filterByDate } from './range'
import type { Attendance, AttendanceStore } from './types'

/**
 * Keeps attendance in a single JSON file.
 * Operations run one at a time so concurrent requests can't overwrite each other.
 */
export class JsonFileAttendanceStore implements AttendanceStore {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly filePath: string) {}

  list(range: PlanRange = {}): Promise<Attendance[]> {
    return this.enqueue(async () => filterByDate(await this.read(), range))
  }

  set(date: string, memberIds: string[]): Promise<Attendance> {
    return this.enqueue(async () => {
      const others = (await this.read()).filter((day) => day.date !== date)
      const days = memberIds.length > 0 ? [...others, { date, memberIds }] : others
      await this.write(days)
      return { date, memberIds }
    })
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task)
    // Keep the queue alive even if this task fails
    this.queue = result.catch(() => undefined)
    return result
  }

  private async read(): Promise<Attendance[]> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8')
      return JSON.parse(raw) as Attendance[]
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw err
    }
  }

  private async write(days: Attendance[]): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true })
    // Write to a temp file then rename, so a crash can't leave half a file
    const tmpPath = `${this.filePath}.tmp`
    await fs.writeFile(tmpPath, JSON.stringify(days, null, 2))
    await fs.rename(tmpPath, this.filePath)
  }
}
