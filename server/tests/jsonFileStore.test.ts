import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'
import { JsonFileMemberStore } from '../src/members/jsonFileStore'

describe('JsonFileMemberStore', () => {
  let dir: string
  let filePath: string

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'meal-planner-'))
    // A nested path that doesn't exist yet, to check the store creates it
    filePath = path.join(dir, 'data', 'members.json')
  })

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true })
  })

  it('returns an empty list when the file does not exist', async () => {
    const store = new JsonFileMemberStore(filePath)

    expect(await store.list()).toEqual([])
  })

  it('adds a member and lists it', async () => {
    const store = new JsonFileMemberStore(filePath)

    const member = await store.add('Sami')

    expect(member).toEqual({ id: expect.any(String), name: 'Sami' })
    expect(await store.list()).toEqual([member])
  })

  it('persists members across store instances', async () => {
    const member = await new JsonFileMemberStore(filePath).add('Sami')

    const reopened = new JsonFileMemberStore(filePath)

    expect(await reopened.list()).toEqual([member])
  })

  it('gives each member a unique id', async () => {
    const store = new JsonFileMemberStore(filePath)

    const a = await store.add('Sami')
    const b = await store.add('Sami')

    expect(a.id).not.toBe(b.id)
  })

  it('keeps every member when adds happen at the same time', async () => {
    const store = new JsonFileMemberStore(filePath)
    const names = ['A', 'B', 'C', 'D', 'E']

    await Promise.all(names.map((name) => store.add(name)))

    const saved = await store.list()
    expect(saved.map((m) => m.name).sort()).toEqual(names)
  })

  it('rejects when the file contains invalid JSON, and keeps working after', async () => {
    await fs.mkdir(path.dirname(filePath), { recursive: true })
    await fs.writeFile(filePath, '{broken')
    const store = new JsonFileMemberStore(filePath)

    await expect(store.list()).rejects.toThrow()

    await fs.writeFile(filePath, '[]')
    expect(await store.list()).toEqual([])
  })

  describe('update', () => {
    it('renames a member and persists the change', async () => {
      const store = new JsonFileMemberStore(filePath)
      const member = await store.add('Sami')

      const updated = await store.update(member.id, 'Samir')

      expect(updated).toEqual({ id: member.id, name: 'Samir' })
      expect(await new JsonFileMemberStore(filePath).list()).toEqual([updated])
    })

    it('returns null for an unknown id and leaves the file alone', async () => {
      const store = new JsonFileMemberStore(filePath)
      const member = await store.add('Sami')

      expect(await store.update('nope', 'Samir')).toBeNull()
      expect(await store.list()).toEqual([member])
    })
  })

  describe('remove', () => {
    it('removes only the matching member and persists the change', async () => {
      const store = new JsonFileMemberStore(filePath)
      const sami = await store.add('Sami')
      const alex = await store.add('Alex')

      expect(await store.remove(sami.id)).toBe(true)

      expect(await new JsonFileMemberStore(filePath).list()).toEqual([alex])
    })

    it('returns false for an unknown id', async () => {
      const store = new JsonFileMemberStore(filePath)
      const member = await store.add('Sami')

      expect(await store.remove('nope')).toBe(false)
      expect(await store.list()).toEqual([member])
    })

    it('handles an add, rename and remove at the same time', async () => {
      const store = new JsonFileMemberStore(filePath)
      const a = await store.add('A')
      const b = await store.add('B')

      await Promise.all([
        store.update(a.id, 'A2'),
        store.remove(b.id),
        store.add('C'),
      ])

      const names = (await store.list()).map((m) => m.name).sort()
      expect(names).toEqual(['A2', 'C'])
    })
  })
})
