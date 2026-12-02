import express, { type ErrorRequestHandler, type Express } from 'express'
import { InMemoryMemberStore } from './members/inMemoryStore'
import { membersRouter } from './members/routes'
import type { MemberStore } from './members/types'

export interface AppDependencies {
  /** Defaults to a non-persistent in-memory store. */
  memberStore?: MemberStore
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
}: AppDependencies = {}): Express {
  const app = express()

  app.use(express.json())

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/api/members', membersRouter(memberStore))

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' })
  })

  app.use(errorHandler)

  return app
}
