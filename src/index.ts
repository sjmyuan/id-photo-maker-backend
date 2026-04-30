import { config } from './config.js'
import { createApp } from './server.js'
import { loadU2NetModel } from './services/u2netService.js'
import { loadFaceDetectionModel } from './services/faceDetectionService.js'

async function main(): Promise<void> {
  console.log('Loading AI models...')

  if (config.corsOrigin === '*') {
    console.warn('WARNING: CORS_ORIGIN is not set — all origins are allowed. Set CORS_ORIGIN in .env before deploying to production.')
  }

  const [u2net, faceDetection] = await Promise.all([
    loadU2NetModel(config.models.u2netPath),
    loadFaceDetectionModel(config.models.faceDetectionPath),
  ])

  console.log('Models loaded.')

  const app = createApp({ u2net, faceDetection })

  app.listen(config.port, () => {
    console.log(`ID Photo Maker backend running on port ${config.port}`)
  })
}

main().catch((err) => {
  console.error('Failed to start server:', err)
  process.exit(1)
})
