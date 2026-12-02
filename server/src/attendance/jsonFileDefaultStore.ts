import { promises as fs } from 'fs'
import path from 'path'
import type { AttendanceDefaultStore } from './defaultTypes'

/**
 * Keeps the usual attendees in a single JSON file.
 * Operations run one at a time so concurrent requests can't overwrite each other.
 */
export class JsonFileAttendanceDefaultStore implements AttendanceDefaultStore {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly filePath: string) {}

  get(): Promise<string[]> {
    return this.enqueue(() => this.read())
  }

  set(memberIds: string[]): Promise<string[]> {
    return this.enqueue(async () => {
      await fs.mkdir(path.dirname(this.filePath), { recursive: true })
      // Write to a temp file then rename, so a crash can't leave half a file
      const tmpPath = `${this.filePath}.tmp`
      await fs.writeFile(tmpPath, JSON.stringify(memberIds, null, 2))
      await fs.rename(tmpPath, this.filePath)
      return memberIds
    })
  }

  private enqueue<T>(task: () => Promise<T>): Promise<T> {
    const result = this.queue.then(task)
    // Keep the queue alive even if this task fails
    this.queue = result.catch(() => undefined)
    return result
  }

  private async read(): Promise<string[]> {
    try {
      return JSON.parse(await fs.readFile(this.filePath, 'utf8')) as string[]
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw err
    }
  }
}
