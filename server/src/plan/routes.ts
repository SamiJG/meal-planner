import { Router } from 'express'
import type { MealStore } from '../meals/types'
import type { PlanStore } from './types'
import { parseDate, parseRange } from './validation'

export function planRouter(planStore: PlanStore, mealStore: MealStore): Router {
  const router = Router()

  router.get('/', async (req, res, next) => {
    try {
      const range = parseRange(req.query)
      if (!range.ok) {
        res.status(400).json({ error: range.error })
        return
      }

      res.json(await planStore.list(range.value))
    } catch (err) {
      next(err)
    }
  })

  router.post('/', async (req, res, next) => {
    try {
      const date = parseDate(req.body?.date)
      if (!date.ok) {
        res.status(400).json({ error: date.error })
        return
      }

      const mealId = req.body?.mealId
      if (typeof mealId !== 'string' || !mealId) {
        res.status(400).json({ error: 'Meal is required' })
        return
      }

      const meals = await mealStore.list()
      if (!meals.some((meal) => meal.id === mealId)) {
        res.status(400).json({ error: 'Unknown meal' })
        return
      }

      res.status(201).json(await planStore.add({ date: date.value, mealId }))
    } catch (err) {
      next(err)
    }
  })

  router.delete('/:id', async (req, res, next) => {
    try {
      const removed = await planStore.remove(req.params.id)
      if (!removed) {
        res.status(404).json({ error: 'Entry not found' })
        return
      }

      res.status(204).end()
    } catch (err) {
      next(err)
    }
  })

  return router
}
