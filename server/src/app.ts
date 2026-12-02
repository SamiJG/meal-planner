import express, { type ErrorRequestHandler, type Express } from 'express'
import { attendanceDefaultRouter } from './attendance/defaultRoutes'
import type { AttendanceDefaultStore } from './attendance/defaultTypes'
import { InMemoryAttendanceDefaultStore } from './attendance/inMemoryDefaultStore'
import { InMemoryAttendanceStore } from './attendance/inMemoryStore'
import { attendanceRouter } from './attendance/routes'
import type { AttendanceStore } from './attendance/types'
import { InMemoryMealStore } from './meals/inMemoryStore'
import { mealsRouter } from './meals/routes'
import type { MealStore } from './meals/types'
import { InMemoryMemberStore } from './members/inMemoryStore'
import { membersRouter } from './members/routes'
import type { MemberStore } from './members/types'
import { InMemoryPlanStore } from './plan/inMemoryStore'
import { planRouter } from './plan/routes'
import type { PlanStore } from './plan/types'

export interface AppDependencies {
  /** Defaults to a non-persistent in-memory store. */
  memberStore?: MemberStore
  /** Defaults to a non-persistent in-memory store. */
  mealStore?: MealStore
  /** Defaults to a non-persistent in-memory store. */
  planStore?: PlanStore
  /** Defaults to a non-persistent in-memory store. */
  attendanceStore?: AttendanceStore
  /** Defaults to a non-persistent in-memory store. */
  attendanceDefaultStore?: AttendanceDefaultStore
}

const errorHandler: ErrorRequestHandler = (err, _req, res, _next) => {
  // Client errors (e.g. malformed JSON) carry a 4xx status; anything else is ours
  const isClientError =
    typeof err?.status === 'number' && err.status >= 400 && err.status < 500

  if (!isClientError) console.error(err)

  res
    .status(isClientError ? err.status : 500)
    .json({ error: isClientError ? 'Invalid request' : 'Internal server error' })
}

/**
 * Builds the Express app without starting a listener,
 * so tests can exercise it directly with supertest.
 */
export function createApp({
  memberStore = new InMemoryMemberStore(),
  mealStore = new InMemoryMealStore(),
  planStore = new InMemoryPlanStore(),
  attendanceStore = new InMemoryAttendanceStore(),
  attendanceDefaultStore = new InMemoryAttendanceDefaultStore(),
}: AppDependencies = {}): Express {
  const app = express()

  app.use(express.json())

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/api/members', membersRouter(memberStore))
  app.use('/api/meals', mealsRouter(mealStore, memberStore))
  app.use('/api/plan', planRouter(planStore, mealStore))
  app.use('/api/attendance-default', attendanceDefaultRouter(attendanceDefaultStore, memberStore))
  app.use('/api/attendance', attendanceRouter(attendanceStore, memberStore))

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' })
  })

  app.use(errorHandler)

  return app
}
