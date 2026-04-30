import express, { type Express } from 'express'
import cors from 'cors'
import { config } from './config.js'
import { createProcessRouter, type Models } from './routes/processRoute.js'
import { createDetectRouter } from './routes/detectRoute.js'

export function createApp(models: Models): Express {
  const app = express()

  app.use(cors({ origin: config.corsOrigin }))
  app.use(express.json())

  app.get('/health', (_req, res) => {
    res.json({ status: 'ok' })
  })

  app.use('/api', createDetectRouter(models.faceDetection))  // pre-flight: validate face presence before heavy /process call
  app.use('/api', createProcessRouter(models))

  return app
}
