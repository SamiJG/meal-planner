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
      update: async () => {
        throw new Error('disk on fire')
      },
      remove: async () => {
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

describe('PATCH /api/members/:id', () => {
  async function appWithMember(name = 'Sami') {
    const app = createApp()
    const created = await request(app).post('/api/members').send({ name })
    return { app, id: created.body.id as string }
  }

  it('renames a member and returns it', async () => {
    const { app, id } = await appWithMember('Sami')

    const res = await request(app).patch(`/api/members/${id}`).send({ name: 'Samir' })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ id, name: 'Samir' })
  })

  it('saves the new name', async () => {
    const { app, id } = await appWithMember('Sami')

    await request(app).patch(`/api/members/${id}`).send({ name: 'Samir' })
    const list = await request(app).get('/api/members')

    expect(list.body).toEqual([{ id, name: 'Samir' }])
  })

  it('trims whitespace from the new name', async () => {
    const { app, id } = await appWithMember()

    const res = await request(app).patch(`/api/members/${id}`).send({ name: '  Samir ' })

    expect(res.body.name).toBe('Samir')
  })

  it('only changes the member that was asked for', async () => {
    const { app, id } = await appWithMember('Sami')
    await request(app).post('/api/members').send({ name: 'Alex' })

    await request(app).patch(`/api/members/${id}`).send({ name: 'Samir' })
    const list = await request(app).get('/api/members')

    expect(list.body.map((m: { name: string }) => m.name)).toEqual(['Samir', 'Alex'])
  })

  it.each([
    ['missing', {}],
    ['not a string', { name: 42 }],
    ['only whitespace', { name: '   ' }],
  ])('rejects a name that is %s and keeps the old one', async (_label, body) => {
    const { app, id } = await appWithMember('Sami')

    const res = await request(app).patch(`/api/members/${id}`).send(body)
    const list = await request(app).get('/api/members')

    expect(res.status).toBe(400)
    expect(res.body).toEqual({ error: 'Name is required' })
    expect(list.body[0].name).toBe('Sami')
  })

  it('rejects a name that is too long', async () => {
    const { app, id } = await appWithMember()

    const res = await request(app)
      .patch(`/api/members/${id}`)
      .send({ name: 'a'.repeat(MAX_NAME_LENGTH + 1) })

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/characters or fewer/)
  })

  it('returns 404 for an unknown member', async () => {
    const res = await request(createApp())
      .patch('/api/members/does-not-exist')
      .send({ name: 'Samir' })

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'Member not found' })
  })
})

describe('DELETE /api/members/:id', () => {
  it('removes the member', async () => {
    const app = createApp()
    const created = await request(app).post('/api/members').send({ name: 'Sami' })

    const res = await request(app).delete(`/api/members/${created.body.id}`)
    const list = await request(app).get('/api/members')

    expect(res.status).toBe(204)
    expect(res.body).toEqual({})
    expect(list.body).toEqual([])
  })

  it('only removes the member that was asked for', async () => {
    const app = createApp()
    const sami = await request(app).post('/api/members').send({ name: 'Sami' })
    await request(app).post('/api/members').send({ name: 'Alex' })

    await request(app).delete(`/api/members/${sami.body.id}`)
    const list = await request(app).get('/api/members')

    expect(list.body.map((m: { name: string }) => m.name)).toEqual(['Alex'])
  })

  it('returns 404 for an unknown member', async () => {
    const res = await request(createApp()).delete('/api/members/does-not-exist')

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'Member not found' })
  })

  it('returns 404 when the member was already removed', async () => {
    const app = createApp()
    const created = await request(app).post('/api/members').send({ name: 'Sami' })
    await request(app).delete(`/api/members/${created.body.id}`)

    const res = await request(app).delete(`/api/members/${created.body.id}`)

    expect(res.status).toBe(404)
  })
})
