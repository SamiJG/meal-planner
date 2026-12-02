import { Router } from 'express'
import type { MemberStore } from '../members/types'
import type { MealChanges, MealStore } from './types'

export const MAX_TITLE_LENGTH = 100
export const MAX_INGREDIENTS = 50
export const MAX_INGREDIENT_LENGTH = 100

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

/** A list of ingredients. Each is trimmed, and blank ones are dropped. */
export function parseIngredients(input: unknown): Parsed<string[]> {
  if (!Array.isArray(input) || !input.every((item) => typeof item === 'string')) {
    return { ok: false, error: 'ingredients must be a list of text' }
  }

  const value = input.map((item: string) => item.trim()).filter(Boolean)
  if (value.length > MAX_INGREDIENTS) {
    return {
      ok: false,
      error: `A meal can have at most ${MAX_INGREDIENTS} ingredients`,
    }
  }
  if (value.some((item) => item.length > MAX_INGREDIENT_LENGTH)) {
    return {
      ok: false,
      error: `Each ingredient must be ${MAX_INGREDIENT_LENGTH} characters or fewer`,
    }
  }

  return { ok: true, value }
}

/** A list of family member ids. Every id must belong to an existing member. */
async function parseLikedBy(
  input: unknown,
  memberStore: MemberStore
): Promise<Parsed<string[]>> {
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

      // likedBy and ingredients are optional when adding a meal
      const likedBy =
        req.body?.likedBy === undefined
          ? ({ ok: true, value: [] } as Parsed<string[]>)
          : await parseLikedBy(req.body.likedBy, memberStore)
      if (!likedBy.ok) {
        res.status(400).json({ error: likedBy.error })
        return
      }

      const ingredients =
        req.body?.ingredients === undefined
          ? ({ ok: true, value: [] } as Parsed<string[]>)
          : parseIngredients(req.body.ingredients)
      if (!ingredients.ok) {
        res.status(400).json({ error: ingredients.error })
        return
      }

      const meal = await mealStore.add({
        title: title.value,
        likedBy: likedBy.value,
        ingredients: ingredients.value,
      })
      res.status(201).json(meal)
    } catch (err) {
      next(err)
    }
  })

  // Changes only the fields that are sent
  router.patch('/:id', async (req, res, next) => {
    try {
      const body = req.body ?? {}
      const changes: MealChanges = {}

      if (body.title !== undefined) {
        const title = parseTitle(body.title)
        if (!title.ok) {
          res.status(400).json({ error: title.error })
          return
        }
        changes.title = title.value
      }

      if (body.likedBy !== undefined) {
        const likedBy = await parseLikedBy(body.likedBy, memberStore)
        if (!likedBy.ok) {
          res.status(400).json({ error: likedBy.error })
          return
        }
        changes.likedBy = likedBy.value
      }

      if (body.ingredients !== undefined) {
        const ingredients = parseIngredients(body.ingredients)
        if (!ingredients.ok) {
          res.status(400).json({ error: ingredients.error })
          return
        }
        changes.ingredients = ingredients.value
      }

      if (Object.keys(changes).length === 0) {
        res.status(400).json({ error: 'Nothing to update' })
        return
      }

      const meal = await mealStore.update(req.params.id, changes)
      if (!meal) {
        res.status(404).json({ error: 'Meal not found' })
        return
      }

      res.json(meal)
    } catch (err) {
      next(err)
    }
  })

  return router
}
