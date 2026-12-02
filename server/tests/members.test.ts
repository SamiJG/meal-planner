import request from 'supertest'
import { createApp } from '../src/app'
import { InMemoryMemberStore } from '../src/members/inMemoryStore'
import { MAX_NAME_LENGTH } from '../src/members/routes'
import type { MemberStore } from '../src/members/types'

describe('GET /api/members', () => {
  it('returns an empty list when nobody has been added', async () => {
    const res = await request(createApp()).get('/api/members')

    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('returns members that have been added', async () => {
    const app = createApp()
    await request(app).post('/api/members').send({ name: 'Sami' })
    await request(app).post('/api/members').send({ name: 'Alex' })

    const res = await request(app).get('/api/members')

    expect(res.status).toBe(200)
    expect(res.body.map((m: { name: string }) => m.name)).toEqual([
      'Sami',
      'Alex',
    ])
  })
})

describe('POST /api/members', () => {
  it('creates a member and returns it with an id', async () => {
    const res = await request(createApp())
      .post('/api/members')
      .send({ name: 'Sami' })

    expect(res.status).toBe(201)
    expect(res.body).toEqual({ id: expect.any(String), name: 'Sami' })
  })

  it('trims whitespace from the name', async () => {
    const res = await request(createApp())
      .post('/api/members')
      .send({ name: '  Sami  ' })

    expect(res.status).toBe(201)
    expect(res.body.name).toBe('Sami')
  })

  it.each([
    ['missing', {}],
    ['not a string', { name: 42 }],
    ['empty', { name: '' }],
    ['only whitespace', { name: '   ' }],
  ])('rejects a name that is %s', async (_label, body) => {
    const res = await request(createApp()).post('/api/members').send(body)

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'Name is required' })
  })

  it('rejects a name that is too long', async () => {
    const res = await request(createApp())
      .post('/api/members')
      .send({ name: 'a'.repeat(MAX_NAME_LENGTH + 1) })

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/characters or fewer/)
  })

  it('does not store a member when validation fails', async () => {
    const store = new InMemoryMemberStore()
    const app = createApp({ memberStore: store })

    await request(app).post('/api/members').send({ name: '' })

    expect(await store.list()).toEqual([])
  })

  it('returns 400 JSON for malformed request bodies', async () => {
    const res = await request(createApp())
      .post('/api/members')
      .set('Content-Type', 'application/json')
      .send('{not json')

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'Invalid request' })
  })

  it('returns 500 JSON when the store fails', async () => {
    jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const failingStore: MemberStore = {
      list: async () => {
        throw new Error('disk on fire')
      },
      add: async () => {
        throw new Error('disk on fire')
      },
    }
    const app = createApp({ memberStore: failingStore })

    const res = await request(app).post('/api/members').send({ name: 'Sami' })

    expect(res.status).toBe(500)
    expect(res.body).toEqual({ error: 'Internal server error' })
    jest.restoreAllMocks()
  })
})
