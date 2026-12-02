import { Router } from 'express'
import type { MemberStore } from '../members/types'
import type { AttendanceDefaultStore } from './defaultTypes'

export function attendanceDefaultRouter(
  defaultStore: AttendanceDefaultStore,
  memberStore: MemberStore
): Router {
  const router = Router()

  router.get('/', async (_req, res, next) => {
    try {
      res.json({ memberIds: await defaultStore.get() })
    } catch (err) {
      next(err)
    }
  })

  // Replaces who is usually in. An empty list means nobody is.
  router.put('/', async (req, res, next) => {
    try {
      const input = req.body?.memberIds
      if (!Array.isArray(input) || !input.every((id) => typeof id === 'string')) {
        res.status(400).json({ error: 'memberIds must be a list of family member ids' })
        return
      }

      const memberIds = [...new Set<string>(input)]
      const known = new Set((await memberStore.list()).map((member) => member.id))
      if (!memberIds.every((id) => known.has(id))) {
        res.status(400).json({ error: 'Unknown family member' })
        return
      }

      res.json({ memberIds: await defaultStore.set(memberIds) })
    } catch (err) {
      next(err)
    }
  })

  return router
}
