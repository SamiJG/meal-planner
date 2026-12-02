import { Router } from 'express'
import type { MemberStore } from '../members/types'
import type { MealStore } from './types'

export const MAX_TITLE_LENGTH = 100

type Parsed<T> = { ok: true; value: T } | { ok: false; error: string }

export function parseTitle(input: unknown): Parsed<string> {
  if (typeof input !== 'string') return { ok: false, error: 'Title is required' }

  const value = input.trim()
  if (!value) return { ok: false, error: 'Title is required' }
  if (value.length > MAX_TITLE_LENGTH) {
    return {
      ok: false,
      error: `Title must be ${MAX_TITLE_LENGTH} characters or fewer`,
    }
  }

  return { ok: true, value }
}

/** `likedBy` is optional, and must only contain ids of existing family members. */
async function parseLikedBy(
  input: unknown,
  memberStore: MemberStore
): Promise<Parsed<string[]>> {
  if (input === undefined) return { ok: true, value: [] }

  if (!Array.isArray(input) || !input.every((id) => typeof id === 'string')) {
    return { ok: false, error: 'likedBy must be a list of family member ids' }
  }

  const knownIds = new Set((await memberStore.list()).map((m) => m.id))
  if (input.some((id) => !knownIds.has(id))) {
    return { ok: false, error: 'Unknown family member' }
  }

  return { ok: true, value: Array.from(new Set<string>(input)) }
}

export function mealsRouter(
  mealStore: MealStore,
  memberStore: MemberStore
): Router {
  const router = Router()

  router.get('/', async (_req, res, next) => {
    try {
      res.json(await mealStore.list())
    } catch (err) {
      next(err)
    }
  })

  router.post('/', async (req, res, next) => {
    try {
      const title = parseTitle(req.body?.title)
      if (!title.ok) {
        res.status(400).json({ error: title.error })
        return
      }

      const likedBy = await parseLikedBy(req.body?.likedBy, memberStore)
      if (!likedBy.ok) {
        res.status(400).json({ error: likedBy.error })
        return
      }

      const meal = await mealStore.add({
        title: title.value,
        likedBy: likedBy.value,
      })
      res.status(201).json(meal)
    } catch (err) {
      next(err)
    }
  })

  return router
}
