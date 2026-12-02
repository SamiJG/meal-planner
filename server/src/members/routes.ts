import { Router } from 'express'
import type { MemberStore } from './types'

export const MAX_NAME_LENGTH = 50

type ParsedName = { ok: true; value: string } | { ok: false; error: string }

export function parseName(input: unknown): ParsedName {
  if (typeof input !== 'string') return { ok: false, error: 'Name is required' }

  const value = input.trim()
  if (!value) return { ok: false, error: 'Name is required' }
  if (value.length > MAX_NAME_LENGTH) {
    return {
      ok: false,
      error: `Name must be ${MAX_NAME_LENGTH} characters or fewer`,
    }
  }

  return { ok: true, value }
}

export function membersRouter(store: MemberStore): Router {
  const router = Router()

  router.get('/', async (_req, res, next) => {
    try {
      res.json(await store.list())
    } catch (err) {
      next(err)
    }
  })

  router.post('/', async (req, res, next) => {
    try {
      const name = parseName(req.body?.name)
      if (!name.ok) {
        res.status(400).json({ error: name.error })
        return
      }

      res.status(201).json(await store.add(name.value))
    } catch (err) {
      next(err)
    }
  })

  return router
}
