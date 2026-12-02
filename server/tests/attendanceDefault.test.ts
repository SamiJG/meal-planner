import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'
import request from 'supertest'
import { createApp } from '../src/app'
import type { AttendanceDefaultStore } from '../src/attendance/defaultTypes'
import { JsonFileAttendanceDefaultStore } from '../src/attendance/jsonFileDefaultStore'
import { InMemoryMemberStore } from '../src/members/inMemoryStore'

async function setup() {
  const memberStore = new InMemoryMemberStore()
  const steve = await memberStore.add('Steve')
  const albie = await memberStore.add('Albie')
  return { app: createApp({ memberStore }), steve, albie }
}

describe('GET /api/attendance-default', () => {
  it('starts with nobody', async () => {
    const res = await request(createApp()).get('/api/attendance-default')

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ memberIds: [] })
  })
})

describe('PUT /api/attendance-default', () => {
  it('sets who is usually in and returns it', async () => {
    const { app, steve, albie } = await setup()

    const put = await request(app)
      .put('/api/attendance-default')
      .send({ memberIds: [steve.id, albie.id] })

    expect(put.status).toBe(200)
    expect(put.body).toEqual({ memberIds: [steve.id, albie.id] })
    expect((await request(app).get('/api/attendance-default')).body).toEqual(put.body)
  })

  it('replaces the list, and an empty list clears it', async () => {
    const { app, steve, albie } = await setup()
    await request(app).put('/api/attendance-default').send({ memberIds: [steve.id, albie.id] })

    await request(app).put('/api/attendance-default').send({ memberIds: [albie.id] })
    expect((await request(app).get('/api/attendance-default')).body.memberIds).toEqual([albie.id])

    await request(app).put('/api/attendance-default').send({ memberIds: [] })
    expect((await request(app).get('/api/attendance-default')).body.memberIds).toEqual([])
  })

  it('ignores repeated ids', async () => {
    const { app, steve } = await setup()

    const res = await request(app)
      .put('/api/attendance-default')
      .send({ memberIds: [steve.id, steve.id] })

    expect(res.body.memberIds).toEqual([steve.id])
  })

  it.each([{}, { memberIds: 'abc' }, { memberIds: [1] }, { memberIds: null }])(
    'rejects memberIds that are not a list of ids: %j',
    async (body) => {
      const res = await request(createApp()).put('/api/attendance-default').send(body)

      expect(res.status).toBe(400)
      expect(res.body.error).toMatch(/memberIds/)
    }
  )

  it('rejects a family member that does not exist, and changes nothing', async () => {
    const { app, steve } = await setup()
    await request(app).put('/api/attendance-default').send({ memberIds: [steve.id] })

    const res = await request(app)
      .put('/api/attendance-default')
      .send({ memberIds: [steve.id, 'ghost'] })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Unknown family member')
    expect((await request(app).get('/api/attendance-default')).body.memberIds).toEqual([steve.id])
  })

  it('answers 500 without leaking details when storage fails', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const failing: AttendanceDefaultStore = {
      get: async () => {
        throw new Error('disk on fire')
      },
      set: async () => {
        throw new Error('disk on fire')
      },
    }
    const app = createApp({ attendanceDefaultStore: failing })

    const get = await request(app).get('/api/attendance-default')
    const put = await request(app).put('/api/attendance-default').send({ memberIds: [] })

    expect([get.status, put.status]).toEqual([500, 500])
    expect(JSON.stringify([get.body, put.body])).not.toMatch(/disk on fire/)
    spy.mockRestore()
  })
})

describe('JsonFileAttendanceDefaultStore', () => {
  let dir: string
  let filePath: string

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'meal-planner-'))
    filePath = path.join(dir, 'data', 'attendance-default.json')
  })

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true })
  })

  it('is empty when the file does not exist', async () => {
    expect(await new JsonFileAttendanceDefaultStore(filePath).get()).toEqual([])
  })

  it('persists across store instances', async () => {
    await new JsonFileAttendanceDefaultStore(filePath).set(['m1', 'm2'])

    expect(await new JsonFileAttendanceDefaultStore(filePath).get()).toEqual(['m1', 'm2'])
  })

  it('replaces the list and leaves no temp file behind', async () => {
    const store = new JsonFileAttendanceDefaultStore(filePath)
    await store.set(['m1', 'm2'])

    await store.set([])

    expect(await store.get()).toEqual([])
    expect(await fs.readdir(path.dirname(filePath))).toEqual(['attendance-default.json'])
  })
})
