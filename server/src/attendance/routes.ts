import { Router } from 'express'
import type { MemberStore } from '../members/types'
import { parseDate, parseRange } from '../plan/validation'
import type { AttendanceStore } from './types'

export function attendanceRouter(
  attendanceStore: AttendanceStore,
  memberStore: MemberStore
): Router {
  const router = Router()

  router.get('/', async (req, res, next) => {
    try {
      const range = parseRange(req.query)
      if (!range.ok) {
        res.status(400).json({ error: range.error })
        return
      }

      res.json(await attendanceStore.list(range.value))
    } catch (err) {
      next(err)
    }
  })

  // Replaces who is in on a day. An empty list says nobody has been picked.
  router.put('/:date', async (req, res, next) => {
    try {
      const date = parseDate(req.params.date)
      if (!date.ok) {
        res.status(400).json({ error: date.error })
        return
      }

      const input = req.body?.memberIds
      if (!Array.isArray(input) || !input.every((id) => typeof id === 'string')) {
        res.status(400).json({ error: 'memberIds must be a list of family member ids' })
        return
      }

      const memberIds = [...new Set<string>(input)]
      const members = await memberStore.list()
      const known = new Set(members.map((member) => member.id))
      if (!memberIds.every((id) => known.has(id))) {
        res.status(400).json({ error: 'Unknown family member' })
        return
      }

      res.json(await attendanceStore.set(date.value, memberIds))
    } catch (err) {
      next(err)
    }
  })

  return router
}
