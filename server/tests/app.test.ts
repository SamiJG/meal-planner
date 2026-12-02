import request from 'supertest'
import { createApp } from '../src/app'

describe('API', () => {
  it('GET /api/health responds with ok', async () => {
    const res = await request(createApp()).get('/api/health')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ status: 'ok' })
  })

  it('returns 404 JSON for unknown API routes', async () => {
    const res = await request(createApp()).get('/api/does-not-exist')

    expect(res.status).toBe(404)
    expect(res.body).toEqual({ error: 'Not found' })
  })
})
