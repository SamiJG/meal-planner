import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'
import { JsonFileMealStore } from '../src/meals/jsonFileStore'

describe('JsonFileMealStore', () => {
  let dir: string
  let filePath: string

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'meal-planner-'))
    // A nested path that doesn't exist yet, to check the store creates it
    filePath = path.join(dir, 'data', 'meals.json')
  })

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true })
  })

  it('returns an empty list when the file does not exist', async () => {
    expect(await new JsonFileMealStore(filePath).list()).toEqual([])
  })

  it('adds a meal and lists it', async () => {
    const store = new JsonFileMealStore(filePath)

    const meal = await store.add({ title: 'Tacos', likedBy: ['a', 'b'] })

    expect(meal).toEqual({ id: expect.any(String), title: 'Tacos', likedBy: ['a', 'b'] })
    expect(await store.list()).toEqual([meal])
  })

  it('persists meals across store instances', async () => {
    const meal = await new JsonFileMealStore(filePath).add({
      title: 'Tacos',
      likedBy: ['a'],
    })

    expect(await new JsonFileMealStore(filePath).list()).toEqual([meal])
  })

  it('gives each meal a unique id', async () => {
    const store = new JsonFileMealStore(filePath)

    const a = await store.add({ title: 'Tacos', likedBy: [] })
    const b = await store.add({ title: 'Tacos', likedBy: [] })

    expect(a.id).not.toBe(b.id)
  })

  it('keeps every meal when adds happen at the same time', async () => {
    const store = new JsonFileMealStore(filePath)
    const titles = ['A', 'B', 'C', 'D', 'E']

    await Promise.all(titles.map((title) => store.add({ title, likedBy: [] })))

    const saved = await store.list()
    expect(saved.map((m) => m.title).sort()).toEqual(titles)
  })
})
