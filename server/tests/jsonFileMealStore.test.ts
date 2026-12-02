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

    const meal = await store.add({
      title: 'Tacos',
      likedBy: ['a', 'b'],
      ingredients: ['Tortillas', 'Beef'],
    })

    expect(meal).toEqual({
      id: expect.any(String),
      title: 'Tacos',
      likedBy: ['a', 'b'],
      ingredients: ['Tortillas', 'Beef'],
    })
    expect(await store.list()).toEqual([meal])
  })

  it('persists meals across store instances', async () => {
    const meal = await new JsonFileMealStore(filePath).add({
      title: 'Tacos',
      likedBy: ['a'],
      ingredients: ['Beef'],
    })

    expect(await new JsonFileMealStore(filePath).list()).toEqual([meal])
  })

  it('gives each meal a unique id', async () => {
    const store = new JsonFileMealStore(filePath)

    const a = await store.add({ title: 'Tacos', likedBy: [], ingredients: [] })
    const b = await store.add({ title: 'Tacos', likedBy: [], ingredients: [] })

    expect(a.id).not.toBe(b.id)
  })

  it('keeps every meal when adds happen at the same time', async () => {
    const store = new JsonFileMealStore(filePath)
    const titles = ['A', 'B', 'C', 'D', 'E']

    await Promise.all(
      titles.map((title) => store.add({ title, likedBy: [], ingredients: [] }))
    )

    const saved = await store.list()
    expect(saved.map((m) => m.title).sort()).toEqual(titles)
  })

  it('gives meals saved before ingredients existed an empty ingredients list', async () => {
    await fs.mkdir(path.dirname(filePath), { recursive: true })
    await fs.writeFile(
      filePath,
      JSON.stringify([{ id: 'old', title: 'Tacos', likedBy: ['a'] }])
    )

    const meals = await new JsonFileMealStore(filePath).list()

    expect(meals).toEqual([
      { id: 'old', title: 'Tacos', likedBy: ['a'], ingredients: [] },
    ])
  })

  describe('update', () => {
    it('changes the fields that are given and persists the change', async () => {
      const store = new JsonFileMealStore(filePath)
      const meal = await store.add({ title: 'Tacos', likedBy: ['a'], ingredients: [] })

      const updated = await store.update(meal.id, {
        title: 'Fish tacos',
        ingredients: ['Fish'],
      })

      expect(updated).toEqual({
        id: meal.id,
        title: 'Fish tacos',
        likedBy: ['a'],
        ingredients: ['Fish'],
      })
      expect(await new JsonFileMealStore(filePath).list()).toEqual([updated])
    })

    it('can empty the lists', async () => {
      const store = new JsonFileMealStore(filePath)
      const meal = await store.add({ title: 'Tacos', likedBy: ['a'], ingredients: ['x'] })

      const updated = await store.update(meal.id, { likedBy: [], ingredients: [] })

      expect(updated).toMatchObject({ likedBy: [], ingredients: [] })
    })

    it('updates a meal saved before ingredients existed', async () => {
      await fs.mkdir(path.dirname(filePath), { recursive: true })
      await fs.writeFile(
        filePath,
        JSON.stringify([{ id: 'old', title: 'Tacos', likedBy: [] }])
      )
      const store = new JsonFileMealStore(filePath)

      await store.update('old', { ingredients: ['Beef'] })

      expect(await store.list()).toEqual([
        { id: 'old', title: 'Tacos', likedBy: [], ingredients: ['Beef'] },
      ])
    })

    it('returns null for an unknown id and leaves the file alone', async () => {
      const store = new JsonFileMealStore(filePath)
      const meal = await store.add({ title: 'Tacos', likedBy: [], ingredients: [] })

      expect(await store.update('nope', { title: 'Soup' })).toBeNull()
      expect(await store.list()).toEqual([meal])
    })

    it('handles an add and an update at the same time', async () => {
      const store = new JsonFileMealStore(filePath)
      const meal = await store.add({ title: 'A', likedBy: [], ingredients: [] })

      await Promise.all([
        store.update(meal.id, { title: 'A2' }),
        store.add({ title: 'B', likedBy: [], ingredients: [] }),
      ])

      expect((await store.list()).map((m) => m.title).sort()).toEqual(['A2', 'B'])
    })
  })
})
