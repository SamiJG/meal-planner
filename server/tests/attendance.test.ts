import request from 'supertest'
import { createApp } from '../src/app'
import { InMemoryAttendanceStore } from '../src/attendance/inMemoryStore'
import type { AttendanceStore } from '../src/attendance/types'
import { InMemoryMemberStore } from '../src/members/inMemoryStore'

async function setup() {
  const memberStore = new InMemoryMemberStore()
  const sami = await memberStore.add('Sami')
  const alex = await memberStore.add('Alex')
  return { app: createApp({ memberStore }), sami, alex }
}

const dates = (body: { date: string }[]) => body.map((d) => d.date)

describe('GET /api/attendance', () => {
  it('returns an empty list when nothing has been set', async () => {
    const res = await request(createApp()).get('/api/attendance')

    expect(res.status).toBe(200)
    expect(res.body).toEqual([])
  })

  it('returns days in date order with who is in', async () => {
    const { app, sami, alex } = await setup()
    await request(app).put('/api/attendance/2026-12-05').send({ memberIds: [sami.id] })
    await request(app).put('/api/attendance/2026-12-01').send({ memberIds: [sami.id, alex.id] })

    const res = await request(app).get('/api/attendance')

    expect(res.body).toEqual([
      { date: '2026-12-01', memberIds: [sami.id, alex.id] },
      { date: '2026-12-05', memberIds: [sami.id] },
    ])
  })

  it('only returns days inside the from/to range, ends included', async () => {
    const { app, sami } = await setup()
    for (const date of ['2026-11-30', '2026-12-01', '2026-12-31', '2027-01-01']) {
      await request(app).put(`/api/attendance/${date}`).send({ memberIds: [sami.id] })
    }

    const res = await request(app).get('/api/attendance?from=2026-12-01&to=2026-12-31')

    expect(dates(res.body)).toEqual(['2026-12-01', '2026-12-31'])
  })

  it.each(['?from=nope', '?to=2026-02-30', '?from=2026-12-02&to=2026-12-01'])(
    'rejects the bad range %s',
    async (query) => {
      const res = await request(createApp()).get(`/api/attendance${query}`)

      expect(res.status).toBe(400)
      expect(res.body.error).toEqual(expect.any(String))
    }
  )
})

describe('PUT /api/attendance/:date', () => {
  it('sets who is in and returns it', async () => {
    const { app, sami, alex } = await setup()

    const res = await request(app)
      .put('/api/attendance/2026-12-02')
      .send({ memberIds: [sami.id, alex.id] })

    expect(res.status).toBe(200)
    expect(res.body).toEqual({ date: '2026-12-02', memberIds: [sami.id, alex.id] })
  })

  it('replaces what was there before', async () => {
    const { app, sami, alex } = await setup()
    await request(app).put('/api/attendance/2026-12-02').send({ memberIds: [sami.id, alex.id] })

    await request(app).put('/api/attendance/2026-12-02').send({ memberIds: [alex.id] })

    const res = await request(app).get('/api/attendance')
    expect(res.body).toEqual([{ date: '2026-12-02', memberIds: [alex.id] }])
  })

  it('clears the day when the list is empty', async () => {
    const { app, sami } = await setup()
    await request(app).put('/api/attendance/2026-12-02').send({ memberIds: [sami.id] })

    const put = await request(app).put('/api/attendance/2026-12-02').send({ memberIds: [] })

    expect(put.status).toBe(200)
    expect(put.body).toEqual({ date: '2026-12-02', memberIds: [] })
    expect((await request(app).get('/api/attendance')).body).toEqual([])
  })

  it('ignores repeated ids', async () => {
    const { app, sami } = await setup()

    const res = await request(app)
      .put('/api/attendance/2026-12-02')
      .send({ memberIds: [sami.id, sami.id] })

    expect(res.body.memberIds).toEqual([sami.id])
  })

  it.each(['2026-02-30', 'tomorrow', '2026-1-1'])('rejects the date %s', async (date) => {
    const { app, sami } = await setup()

    const res = await request(app).put(`/api/attendance/${date}`).send({ memberIds: [sami.id] })

    expect(res.status).toBe(400)
    expect(res.body.error).toMatch(/date/i)
  })

  it.each([{}, { memberIds: 'abc' }, { memberIds: [1] }, { memberIds: null }])(
    'rejects memberIds that are not a list of ids: %j',
    async (body) => {
      const res = await request(createApp()).put('/api/attendance/2026-12-02').send(body)

      expect(res.status).toBe(400)
      expect(res.body.error).toMatch(/memberIds/)
    }
  )

  it('rejects a family member that does not exist, and changes nothing', async () => {
    const { app, sami } = await setup()
    await request(app).put('/api/attendance/2026-12-02').send({ memberIds: [sami.id] })

    const res = await request(app)
      .put('/api/attendance/2026-12-02')
      .send({ memberIds: [sami.id, 'ghost'] })

    expect(res.status).toBe(400)
    expect(res.body.error).toBe('Unknown family member')
    expect((await request(app).get('/api/attendance')).body).toEqual([
      { date: '2026-12-02', memberIds: [sami.id] },
    ])
  })

  it('answers 500 without leaking details when storage fails', async () => {
    const spy = jest.spyOn(console, 'error').mockImplementation(() => undefined)
    const failingStore: AttendanceStore = {
      list: async () => {
        throw new Error('disk on fire')
      },
      set: async () => {
        throw new Error('disk on fire')
      },
    }
    const app = createApp({ attendanceStore: failingStore })

    const get = await request(app).get('/api/attendance')
    const put = await request(app).put('/api/attendance/2026-12-02').send({ memberIds: [] })

    expect(get.status).toBe(500)
    expect(put.status).toBe(500)
    expect(JSON.stringify([get.body, put.body])).not.toMatch(/disk on fire/)
    spy.mockRestore()
  })
})

describe('InMemoryAttendanceStore', () => {
  it('does not let callers change what it holds', async () => {
    const store = new InMemoryAttendanceStore()
    const ids = ['m1']
    await store.set('2026-12-02', ids)
    ids.push('m2')
    const [day] = await store.list()
    day.memberIds.push('m3')

    expect(await store.list()).toEqual([{ date: '2026-12-02', memberIds: ['m1'] }])
  })
})
