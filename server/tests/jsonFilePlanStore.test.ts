import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'
import { JsonFilePlanStore } from '../src/plan/jsonFileStore'

describe('JsonFilePlanStore', () => {
  let dir: string
  let filePath: string

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'meal-planner-'))
    // A nested path that doesn't exist yet, to check the store creates it
    filePath = path.join(dir, 'data', 'plan.json')
  })

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true })
  })

  it('returns an empty list when the file does not exist', async () => {
    expect(await new JsonFilePlanStore(filePath).list()).toEqual([])
  })

  it('adds an entry and lists it', async () => {
    const store = new JsonFilePlanStore(filePath)

    const entry = await store.add({ date: '2026-12-02', mealId: 'm1' })

    expect(entry).toEqual({ id: expect.any(String), date: '2026-12-02', mealId: 'm1' })
    expect(await store.list()).toEqual([entry])
  })

  it('persists entries across store instances', async () => {
    const entry = await new JsonFilePlanStore(filePath).add({
      date: '2026-12-02',
      mealId: 'm1',
    })

    expect(await new JsonFilePlanStore(filePath).list()).toEqual([entry])
  })

  it('lists entries in date order, limited to the range', async () => {
    const store = new JsonFilePlanStore(filePath)
    await store.add({ date: '2026-12-05', mealId: 'a' })
    await store.add({ date: '2026-11-20', mealId: 'b' })
    await store.add({ date: '2026-12-01', mealId: 'c' })

    const all = await store.list()
    const december = await store.list({ from: '2026-12-01', to: '2026-12-31' })

    expect(all.map((e) => e.date)).toEqual(['2026-11-20', '2026-12-01', '2026-12-05'])
    expect(december.map((e) => e.date)).toEqual(['2026-12-01', '2026-12-05'])
  })

  it('removes only the matching entry and persists the change', async () => {
    const store = new JsonFilePlanStore(filePath)
    const a = await store.add({ date: '2026-12-02', mealId: 'a' })
    const b = await store.add({ date: '2026-12-02', mealId: 'b' })

    expect(await store.remove(a.id)).toBe(true)

    expect(await new JsonFilePlanStore(filePath).list()).toEqual([b])
  })

  it('returns false when removing an unknown id', async () => {
    const store = new JsonFilePlanStore(filePath)
    const entry = await store.add({ date: '2026-12-02', mealId: 'a' })

    expect(await store.remove('nope')).toBe(false)
    expect(await store.list()).toEqual([entry])
  })

  it('keeps every entry when adds happen at the same time', async () => {
    const store = new JsonFilePlanStore(filePath)
    const ids = ['a', 'b', 'c', 'd', 'e']

    await Promise.all(ids.map((mealId) => store.add({ date: '2026-12-02', mealId })))

    const saved = await store.list()
    expect(saved.map((e) => e.mealId).sort()).toEqual(ids)
    expect(new Set(saved.map((e) => e.id)).size).toBe(ids.length)
  })
})
