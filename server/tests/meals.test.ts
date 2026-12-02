import request from 'supertest'
import { createApp } from '../src/app'
import {
  MAX_INGREDIENT_LENGTH,
  MAX_INGREDIENTS,
  MAX_TITLE_LENGTH,
} from '../src/meals/routes'
import type { MealStore } from '../src/meals/types'
import { InMemoryMemberStore } from '../src/members/inMemoryStore'

async function setup() {
  const memberStore = new InMemoryMemberStore()
  const sami = await memberStore.add('Sami')
  const alex = await memberStore.add('Alex')
  const app = createApp({ memberStore })
  return { app, sami, alex, memberStore }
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
      ingredients: [],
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

  it('defaults to nobody liking it and no ingredients when they are left out', async () => {
    const res = await request(createApp()).post('/api/meals').send({ title: 'Soup' })

    expect(res.status).toBe(201)
    expect(res.body.likedBy).toEqual([])
    expect(res.body.ingredients).toEqual([])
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
    ['null', null],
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
    await request(app).post('/api/meals').send({ title: 'Tacos', ingredients: 'eggs' })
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
      update: async () => {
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

describe('ingredients when adding a meal', () => {
  it('saves the ingredients in order', async () => {
    const res = await request(createApp())
      .post('/api/meals')
      .send({ title: 'Pancakes', ingredients: ['Flour', 'Eggs', 'Milk'] })

    expect(res.status).toBe(201)
    expect(res.body.ingredients).toEqual(['Flour', 'Eggs', 'Milk'])
  })

  it('trims each ingredient and drops blank ones', async () => {
    const res = await request(createApp())
      .post('/api/meals')
      .send({ title: 'Pancakes', ingredients: ['  Flour ', '', '   ', 'Eggs'] })

    expect(res.body.ingredients).toEqual(['Flour', 'Eggs'])
  })

  it.each([
    ['not a list', 'flour, eggs'],
    ['a list with a non-string', ['flour', 2]],
    ['null', null],
  ])('rejects ingredients that are %s', async (_label, ingredients) => {
    const res = await request(createApp())
      .post('/api/meals')
      .send({ title: 'Pancakes', ingredients })

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'ingredients must be a list of text' })
  })

  it('accepts the most ingredients allowed and rejects one more', async () => {
    const app = createApp()
    const make = (count: number) =>
      Array.from({ length: count }, (_, i) => `Ingredient ${i + 1}`)

    const ok = await request(app)
      .post('/api/meals')
      .send({ title: 'Big', ingredients: make(MAX_INGREDIENTS) })
    const tooMany = await request(app)
      .post('/api/meals')
      .send({ title: 'Bigger', ingredients: make(MAX_INGREDIENTS + 1) })

    expect(ok.status).toBe(201)
    expect(tooMany.status).toBe(400)
    expect(tooMany.body.error).toMatch(/at most 50 ingredients/)
  })

  it('rejects an ingredient that is too long', async () => {
    const res = await request(createApp())
      .post('/api/meals')
      .send({ title: 'Pancakes', ingredients: ['a'.repeat(MAX_INGREDIENT_LENGTH + 1)] })

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/Each ingredient must be 100 characters or fewer/)
  })
})

describe('PATCH /api/meals/:id', () => {
  async function appWithMeal() {
    const { app, sami, alex } = await setup()
    const created = await request(app)
      .post('/api/meals')
      .send({ title: 'Tacos', likedBy: [sami.id], ingredients: ['Tortillas'] })
    return { app, sami, alex, id: created.body.id as string }
  }

  it('changes every field that is sent and returns the meal', async () => {
    const { app, alex, id } = await appWithMeal()

    const res = await request(app)
      .patch(`/api/meals/${id}`)
      .send({ title: 'Fish tacos', likedBy: [alex.id], ingredients: ['Fish', 'Lime'] })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({
      id,
      title: 'Fish tacos',
      likedBy: [alex.id],
      ingredients: ['Fish', 'Lime'],
    })
  })

  it('saves the change', async () => {
    const { app, id } = await appWithMeal()

    await request(app).patch(`/api/meals/${id}`).send({ title: 'Fish tacos' })
    const list = await request(app).get('/api/meals')

    expect(list.body.map((m: { title: string }) => m.title)).toEqual(['Fish tacos'])
  })

  it('leaves fields that are not sent as they were', async () => {
    const { app, sami, id } = await appWithMeal()

    const res = await request(app).patch(`/api/meals/${id}`).send({ title: 'Fish tacos' })

    expect(res.body.likedBy).toEqual([sami.id])
    expect(res.body.ingredients).toEqual(['Tortillas'])
  })

  it('can clear who likes it and the ingredients', async () => {
    const { app, id } = await appWithMeal()

    const res = await request(app)
      .patch(`/api/meals/${id}`)
      .send({ likedBy: [], ingredients: [] })

    expect(res.status).toBe(200)
    expect(res.body.likedBy).toEqual([])
    expect(res.body.ingredients).toEqual([])
  })

  it('trims the title and cleans up the ingredients like adding does', async () => {
    const { app, id } = await appWithMeal()

    const res = await request(app)
      .patch(`/api/meals/${id}`)
      .send({ title: '  Fish tacos ', ingredients: [' Fish ', ''] })

    expect(res.body.title).toBe('Fish tacos')
    expect(res.body.ingredients).toEqual(['Fish'])
  })

  it('only changes the meal that was asked for', async () => {
    const { app, id } = await appWithMeal()
    await request(app).post('/api/meals').send({ title: 'Soup' })

    await request(app).patch(`/api/meals/${id}`).send({ title: 'Fish tacos' })
    const list = await request(app).get('/api/meals')

    expect(list.body.map((m: { title: string }) => m.title)).toEqual(['Fish tacos', 'Soup'])
  })

  it.each([
    ['empty', { title: '' }],
    ['only whitespace', { title: '   ' }],
    ['not a string', { title: 5 }],
  ])('rejects a title that is %s and keeps the old meal', async (_label, body) => {
    const { app, id } = await appWithMeal()

    const res = await request(app).patch(`/api/meals/${id}`).send(body)
    const list = await request(app).get('/api/meals')

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'Title is required' })
    expect(list.body[0].title).toBe('Tacos')
  })

  it('rejects unknown family members', async () => {
    const { app, id } = await appWithMeal()

    const res = await request(app).patch(`/api/meals/${id}`).send({ likedBy: ['nope'] })

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'Unknown family member' })
  })

  it('rejects ingredients that are not a list', async () => {
    const { app, id } = await appWithMeal()

    const res = await request(app).patch(`/api/meals/${id}`).send({ ingredients: 'eggs' })

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'ingredients must be a list of text' })
  })

  it('changes nothing when one of the fields is invalid', async () => {
    const { app, id } = await appWithMeal()

    await request(app)
      .patch(`/api/meals/${id}`)
      .send({ title: 'Fish tacos', ingredients: 'eggs' })
    const list = await request(app).get('/api/meals')

    expect(list.body[0].title).toBe('Tacos')
  })

  it('rejects a request that changes nothing', async () => {
    const { app, id } = await appWithMeal()

    const res = await request(app).patch(`/api/meals/${id}`).send({})

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'Nothing to update' })
  })

  it('returns 404 for an unknown meal', async () => {
    const res = await request(createApp())
      .patch('/api/meals/does-not-exist')
      .send({ title: 'Fish tacos' })

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'Meal not found' })
  })

  it('returns 500 JSON when the store fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const failingStore: MealStore = {
      list: async () => [],
      add: async () => {
        throw new Error('disk on fire')
      },
      update: async () => {
        throw new Error('disk on fire')
      },
    }
    const app = createApp({ mealStore: failingStore })

    const res = await request(app).patch('/api/meals/1').send({ title: 'Fish tacos' })

    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: 'Internal server error' })
    jest.restoreAllMocks()
  })
})
