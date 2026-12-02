import request from 'supertest'
import { createApp } from '../src/app'
import { MAX_TITLE_LENGTH } from '../src/meals/routes'
import type { MealStore } from '../src/meals/types'
import { InMemoryMemberStore } from '../src/members/inMemoryStore'

async function setup() {
  const memberStore = new InMemoryMemberStore()
  const sami = await memberStore.add('Sami')
  const alex = await memberStore.add('Alex')
  const app = createApp({ memberStore })
  return { app, sami, alex }
}

describe('GET /api/meals', () => {
  it('returns an empty list when no meals have been added', async () => {
    const res = await request(createApp()).get('/api/meals')

    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('returns meals in the order they were added', async () => {
    const { app, sami } = await setup()
    await request(app).post('/api/meals').send({ title: 'Tacos', likedBy: [sami.id] })
    await request(app).post('/api/meals').send({ title: 'Soup' })

    const res = await request(app).get('/api/meals')

    expect(res.status).toBe(200)
    expect(res.body.map((m: { title: string }) => m.title)).toEqual(['Tacos', 'Soup'])
  })
})

describe('POST /api/meals', () => {
  it('creates a meal with the family members who like it', async () => {
    const { app, sami, alex } = await setup()

    const res = await request(app)
      .post('/api/meals')
      .send({ title: 'Tacos', likedBy: [sami.id, alex.id] })

    expect(res.status).toBe(201)
    expect(res.body).toEqual({
      id: expect.any(String),
      title: 'Tacos',
      likedBy: [sami.id, alex.id],
    })
  })

  it('saves the meal so it appears in the list', async () => {
    const { app, sami } = await setup()
    const created = await request(app)
      .post('/api/meals')
      .send({ title: 'Tacos', likedBy: [sami.id] })

    const list = await request(app).get('/api/meals')

    expect(list.body).toEqual([created.body])
  })

  it('defaults to nobody liking it when likedBy is left out', async () => {
    const res = await request(createApp()).post('/api/meals').send({ title: 'Soup' })

    expect(res.status).toBe(201)
    expect(res.body.likedBy).toEqual([])
  })

  it('trims whitespace from the title', async () => {
    const res = await request(createApp())
      .post('/api/meals')
      .send({ title: '  Soup  ' })

    expect(res.body.title).toBe('Soup')
  })

  it('ignores duplicate ids in likedBy', async () => {
    const { app, sami } = await setup()

    const res = await request(app)
      .post('/api/meals')
      .send({ title: 'Tacos', likedBy: [sami.id, sami.id] })

    expect(res.body.likedBy).toEqual([sami.id])
  })

  it.each([
    ['missing', {}],
    ['not a string', { title: 42 }],
    ['empty', { title: '' }],
    ['only whitespace', { title: '   ' }],
  ])('rejects a title that is %s', async (_label, body) => {
    const res = await request(createApp()).post('/api/meals').send(body)

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'Title is required' })
  })

  it('rejects a title that is too long', async () => {
    const res = await request(createApp())
      .post('/api/meals')
      .send({ title: 'a'.repeat(MAX_TITLE_LENGTH + 1) })

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/characters or fewer/)
  })

  it.each([
    ['not a list', 'sami'],
    ['a list with a non-string', [1, 2]],
  ])('rejects likedBy that is %s', async (_label, likedBy) => {
    const res = await request(createApp())
      .post('/api/meals')
      .send({ title: 'Tacos', likedBy })

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'likedBy must be a list of family member ids' })
  })

  it('rejects likedBy ids that are not family members', async () => {
    const { app, sami } = await setup()

    const res = await request(app)
      .post('/api/meals')
      .send({ title: 'Tacos', likedBy: [sami.id, 'not-a-member'] })

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'Unknown family member' })
  })

  it('does not store a meal when validation fails', async () => {
    const { app } = await setup()

    await request(app).post('/api/meals').send({ title: 'Tacos', likedBy: ['nope'] })
    await request(app).post('/api/meals').send({ title: '' })
    const list = await request(app).get('/api/meals')

    expect(list.body).toEqual([])
  })

  it('returns 500 JSON when the store fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const failingStore: MealStore = {
      list: async () => {
        throw new Error('disk on fire')
      },
      add: async () => {
        throw new Error('disk on fire')
      },
    }
    const app = createApp({ mealStore: failingStore })

    const res = await request(app).post('/api/meals').send({ title: 'Tacos' })

    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: 'Internal server error' })
    jest.restoreAllMocks()
  })
})
