import { randomUUID } from 'crypto'
import { promises as fs } from 'fs'
import path from 'path'
import type { FamilyMember, MemberStore } from './types'

/**
 * Keeps family members in a single JSON file.
 * Operations run one at a time so concurrent requests can't overwrite each other.
 */
export class JsonFileMemberStore implements MemberStore {
  private queue: Promise<unknown> = Promise.resolve()

  constructor(private readonly filePath: string) {}

  list(): Promise<FamilyMember[]> {
    return this.enqueue(() => this.read())
  }

  add(name: string): Promise<FamilyMember> {
    return this.enqueue(async () => {
      const members = await this.read()
      const member = { id: randomUUID(), name }
      members.push(member)
      await this.write(members)
      return member
    })
  }

  update(id: string, name: string): Promise<FamilyMember | null> {
    return this.enqueue(async () => {
      const members = await this.read()
      const member = members.find((m) => m.id === id)
      if (!member) return null

      member.name = name
      await this.write(members)
      return member
    })
  }

  remove(id: string): Promise<boolean> {
    return this.enqueue(async () => {
      const members = await this.read()
      const remaining = members.filter((m) => m.id !== id)
      if (remaining.length === members.length) return false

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

  private async read(): Promise<FamilyMember[]> {
    try {
      const raw = await fs.readFile(this.filePath, 'utf8')
      return JSON.parse(raw) as FamilyMember[]
    } catch (err) {
      if ((err as NodeJS.ErrnoException).code === 'ENOENT') return []
      throw err
    }
  }

  private async write(members: FamilyMember[]): Promise<void> {
    await fs.mkdir(path.dirname(this.filePath), { recursive: true })
    // Write to a temp file then rename, so a crash can't leave half a file
    const tmpPath = `${this.filePath}.tmp`
    await fs.writeFile(tmpPath, JSON.stringify(members, null, 2))
    await fs.rename(tmpPath, this.filePath)
  }
}
