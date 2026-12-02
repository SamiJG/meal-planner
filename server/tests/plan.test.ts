import request from 'supertest'
import { createApp } from '../src/app'
import { InMemoryMealStore } from '../src/meals/inMemoryStore'
import type { PlanStore } from '../src/plan/types'

async function setup() {
  const mealStore = new InMemoryMealStore()
  const tacos = await mealStore.add({ title: 'Tacos', likedBy: [], ingredients: [] })
  const soup = await mealStore.add({ title: 'Soup', likedBy: [], ingredients: [] })
  const app = createApp({ mealStore })
  return { app, tacos, soup }
}

describe('GET /api/plan', () => {
  it('returns an empty list when nothing has been planned', async () => {
    const res = await request(createApp()).get('/api/plan')

    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('returns planned meals in date order', async () => {
    const { app, tacos, soup } = await setup()
    await request(app).post('/api/plan').send({ date: '2026-12-05', mealId: tacos.id })
    await request(app).post('/api/plan').send({ date: '2026-12-01', mealId: soup.id })

    const res = await request(app).get('/api/plan')

    expect(res.body.map((e: { date: string }) => e.date)).toEqual([
      '2026-12-01',
      '2026-12-05',
    ])
  })

  it('only returns entries inside the from/to range, ends included', async () => {
    const { app, tacos } = await setup()
    for (const date of ['2026-11-30', '2026-12-01', '2026-12-31', '2027-01-01']) {
      await request(app).post('/api/plan').send({ date, mealId: tacos.id })
    }

    const res = await request(app).get('/api/plan?from=2026-12-01&to=2026-12-31')

    expect(res.status).toBe(200)
    expect(res.body.map((e: { date: string }) => e.date)).toEqual([
      '2026-12-01',
      '2026-12-31',
    ])
  })

  it('accepts a range with only one end', async () => {
    const { app, tacos } = await setup()
    for (const date of ['2026-11-30', '2026-12-01']) {
      await request(app).post('/api/plan').send({ date, mealId: tacos.id })
    }

    const res = await request(app).get('/api/plan?from=2026-12-01')

    expect(res.body.map((e: { date: string }) => e.date)).toEqual(['2026-12-01'])
  })

  it.each([
    ['from is not a date', '?from=tomorrow', /from must be a real date/],
    ['to is not a real day', '?to=2026-02-30', /to must be a real date/],
    ['from is after to', '?from=2026-12-31&to=2026-12-01', /from must not be after to/],
    ['from is given twice', '?from=2026-12-01&from=2026-12-02', /from is required/],
  ])('rejects a range where %s', async (_label, query, message) => {
    const res = await request(createApp()).get(`/api/plan${query}`)

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(message)
  })
})

describe('POST /api/plan', () => {
  it('plans a meal on a day', async () => {
    const { app, tacos } = await setup()

    const res = await request(app)
      .post('/api/plan')
      .send({ date: '2026-12-02', mealId: tacos.id })

    expect(res.status).toBe(201)
    expect(res.body).toEqual({
      id: expect.any(String),
      date: '2026-12-02',
      mealId: tacos.id,
    })
  })

  it('saves the entry so it appears in the list', async () => {
    const { app, tacos } = await setup()
    const created = await request(app)
      .post('/api/plan')
      .send({ date: '2026-12-02', mealId: tacos.id })

    const list = await request(app).get('/api/plan')

    expect(list.body).toEqual([created.body])
  })

  it('allows more than one meal on the same day', async () => {
    const { app, tacos, soup } = await setup()
    await request(app).post('/api/plan').send({ date: '2026-12-02', mealId: tacos.id })
    await request(app).post('/api/plan').send({ date: '2026-12-02', mealId: soup.id })

    const list = await request(app).get('/api/plan')

    expect(list.body.map((e: { mealId: string }) => e.mealId)).toEqual([
      tacos.id,
      soup.id,
    ])
  })

  it.each([
    ['missing', undefined, 'Date is required'],
    ['not a string', 20261202, 'Date is required'],
    ['in the wrong format', '02/12/2026', 'Date must be a real date in YYYY-MM-DD format'],
    ['a day that does not exist', '2026-02-30', 'Date must be a real date in YYYY-MM-DD format'],
  ])('rejects a date that is %s', async (_label, date, error) => {
    const { app, tacos } = await setup()

    const res = await request(app).post('/api/plan').send({ date, mealId: tacos.id })

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error })
  })

  it.each([
    ['missing', {}],
    ['not a string', { mealId: 7 }],
    ['empty', { mealId: '' }],
  ])('rejects a meal that is %s', async (_label, body) => {
    const res = await request(createApp())
      .post('/api/plan')
      .send({ date: '2026-12-02', ...body })

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'Meal is required' })
  })

  it('rejects a meal that does not exist', async () => {
    const { app } = await setup()

    const res = await request(app)
      .post('/api/plan')
      .send({ date: '2026-12-02', mealId: 'not-a-meal' })

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'Unknown meal' })
  })

  it('does not store anything when validation fails', async () => {
    const { app } = await setup()

    await request(app).post('/api/plan').send({ date: '2026-12-02', mealId: 'nope' })
    await request(app).post('/api/plan').send({ date: 'bad', mealId: 'nope' })
    const list = await request(app).get('/api/plan')

    expect(list.body).toEqual([])
  })

  it('returns 500 JSON when the store fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const failingStore: PlanStore = {
      list: async () => {
        throw new Error('disk on fire')
      },
      add: async () => {
        throw new Error('disk on fire')
      },
      remove: async () => {
        throw new Error('disk on fire')
      },
    }
    const mealStore = new InMemoryMealStore()
    const meal = await mealStore.add({ title: 'Tacos', likedBy: [], ingredients: [] })
    const app = createApp({ mealStore, planStore: failingStore })

    const res = await request(app)
      .post('/api/plan')
      .send({ date: '2026-12-02', mealId: meal.id })

    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: 'Internal server error' })
    jest.restoreAllMocks()
  })
})

describe('DELETE /api/plan/:id', () => {
  it('removes the entry', async () => {
    const { app, tacos } = await setup()
    const created = await request(app)
      .post('/api/plan')
      .send({ date: '2026-12-02', mealId: tacos.id })

    const res = await request(app).delete(`/api/plan/${created.body.id}`)
    const list = await request(app).get('/api/plan')

    expect(res.status).toBe(204)
    expect(list.body).toEqual([])
  })

  it('only removes the entry that was asked for', async () => {
    const { app, tacos, soup } = await setup()
    const first = await request(app)
      .post('/api/plan')
      .send({ date: '2026-12-02', mealId: tacos.id })
    await request(app).post('/api/plan').send({ date: '2026-12-02', mealId: soup.id })

    await request(app).delete(`/api/plan/${first.body.id}`)
    const list = await request(app).get('/api/plan')

    expect(list.body.map((e: { mealId: string }) => e.mealId)).toEqual([soup.id])
  })

  it('returns 404 for an unknown entry', async () => {
    const res = await request(createApp()).delete('/api/plan/does-not-exist')

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'Entry not found' })
  })

  it('returns 404 when the entry was already removed', async () => {
    const { app, tacos } = await setup()
    const created = await request(app)
      .post('/api/plan')
      .send({ date: '2026-12-02', mealId: tacos.id })
    await request(app).delete(`/api/plan/${created.body.id}`)

    const res = await request(app).delete(`/api/plan/${created.body.id}`)

    expect(res.status).toBe(404)
  })
})
