import { promises as fs } from 'fs'
import os from 'os'
import path from 'path'
import { JsonFileAttendanceStore } from '../src/attendance/jsonFileStore'

describe('JsonFileAttendanceStore', () => {
  let dir: string
  let filePath: string

  beforeEach(async () => {
    dir = await fs.mkdtemp(path.join(os.tmpdir(), 'meal-planner-'))
    // A nested path that doesn't exist yet, to check the store creates it
    filePath = path.join(dir, 'data', 'attendance.json')
  })

  afterEach(async () => {
    await fs.rm(dir, { recursive: true, force: true })
  })

  it('returns an empty list when the file does not exist', async () => {
    expect(await new JsonFileAttendanceStore(filePath).list()).toEqual([])
  })

  it('sets a day and lists it', async () => {
    const store = new JsonFileAttendanceStore(filePath)

    const day = await store.set('2026-12-02', ['m1', 'm2'])

    expect(day).toEqual({ date: '2026-12-02', memberIds: ['m1', 'm2'] })
    expect(await store.list()).toEqual([day])
  })

  it('persists across store instances', async () => {
    await new JsonFileAttendanceStore(filePath).set('2026-12-02', ['m1'])

    expect(await new JsonFileAttendanceStore(filePath).list()).toEqual([
      { date: '2026-12-02', memberIds: ['m1'] },
    ])
  })

  it('replaces a day, leaving other days alone', async () => {
    const store = new JsonFileAttendanceStore(filePath)
    await store.set('2026-12-02', ['m1', 'm2'])
    await store.set('2026-12-03', ['m1'])

    await store.set('2026-12-02', ['m2'])

    expect(await store.list()).toEqual([
      { date: '2026-12-02', memberIds: ['m2'] },
      { date: '2026-12-03', memberIds: ['m1'] },
    ])
  })

  it('removes the day from the file when the list is empty', async () => {
    const store = new JsonFileAttendanceStore(filePath)
    await store.set('2026-12-02', ['m1'])

    await store.set('2026-12-02', [])

    expect(await store.list()).toEqual([])
    expect(JSON.parse(await fs.readFile(filePath, 'utf8'))).toEqual([])
  })

  it('keeps every change when many are made at once', async () => {
    const store = new JsonFileAttendanceStore(filePath)
    const days = Array.from({ length: 20 }, (_, i) => `2026-12-${String(i + 1).padStart(2, '0')}`)

    await Promise.all(days.map((date) => store.set(date, ['m1'])))

    expect((await store.list()).map((d) => d.date)).toEqual(days)
  })

  it('limits the list to a range', async () => {
    const store = new JsonFileAttendanceStore(filePath)
    for (const date of ['2026-11-30', '2026-12-01', '2026-12-02']) await store.set(date, ['m1'])

    expect((await store.list({ from: '2026-12-01', to: '2026-12-01' })).map((d) => d.date)).toEqual([
      '2026-12-01',
    ])
  })

  it('does not leave a temp file behind', async () => {
    await new JsonFileAttendanceStore(filePath).set('2026-12-02', ['m1'])

    expect(await fs.readdir(path.dirname(filePath))).toEqual(['attendance.json'])
  })
})
