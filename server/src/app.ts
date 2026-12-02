import express, { type Express } from 'express'

/**
 * Builds the Express app without starting a listener,
 * so tests can exercise it directly with supertest.
 */
export function createApp(): Express {
  const app = express()

  app.use(express.json())

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'Not found' })
  })

  return app
}
