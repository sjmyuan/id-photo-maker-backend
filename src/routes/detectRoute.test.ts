import { describe, it, expect, vi, beforeEach } from 'vitest'
import request from 'supertest'
import express from 'express'
import { createDetectRouter } from './detectRoute.js'
import type { FaceDetectionModel } from '../services/faceDetectionService.js'

// Mock the orchestrator so we don't need real models or real images
vi.mock('../services/faceDetectOrchestrator.js', () => ({
  detectFaceInImage: vi.fn(),
}))

import { detectFaceInImage } from '../services/faceDetectOrchestrator.js'

const mockFaceDetection = {} as FaceDetectionModel

function buildApp() {
  const app = express()
  app.use(express.json())
  app.use('/api', createDetectRouter(mockFaceDetection))
  return app
}

const fakeJpeg = Buffer.from(
  '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAAgGBgcGBQgHBwcJCQgKDBQNDAsLDBkSEw8U' +
  'HRofHh0aHBwgJC4nICIsIxwcKDcpLDAxNDQ0Hyc5PTgyPC4zNDL/2wBDAQkJCQwLDBgN' +
  'DRgyIRwhMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIyMjIy' +
  'MjL/wAARCAABAAEDASIAAhEBAxEB/8QAFAABAAAAAAAAAAAAAAAAAAAACf/EABQQAQAAAAAA' +
  'AAAAAAAAAAAAAP/EABQBAQAAAAAAAAAAAAAAAAAAAAD/xAAUEQEAAAAAAAAAAAAAAAAAAAAA' +
  '/9oADAMBAAIRAxEAPwCwABmX/9k=',
  'base64',
)

beforeEach(() => {
  vi.resetAllMocks()
})

describe('POST /api/detect', () => {
  it('returns 200 with face data on success', async () => {
    vi.mocked(detectFaceInImage).mockResolvedValue({
      imageWidth: 800,
      imageHeight: 600,
      face: { x: 100, y: 80, width: 200, height: 250 },
    })

    const res = await request(buildApp())
      .post('/api/detect')
      .attach('image', fakeJpeg, { filename: 'photo.jpg', contentType: 'image/jpeg' })

    expect(res.status).toBe(200)
    expect(res.body.success).toBe(true)
    expect(res.body.imageWidth).toBe(800)
    expect(res.body.imageHeight).toBe(600)
    expect(res.body.face).toEqual({ x: 100, y: 80, width: 200, height: 250 })
  })

  it('returns 400 when no file is uploaded', async () => {
    const res = await request(buildApp())
      .post('/api/detect')

    expect(res.status).toBe(400)
    expect(res.body.success).toBe(false)
    expect(res.body.errors[0].type).toBe('validation')
  })

  it('returns 400 when orchestrator returns validation errors', async () => {
    vi.mocked(detectFaceInImage).mockResolvedValue({
      errors: [{ type: 'validation', message: 'Invalid file type.' }],
    })

    const res = await request(buildApp())
      .post('/api/detect')
      .attach('image', fakeJpeg, { filename: 'photo.jpg', contentType: 'image/jpeg' })

    expect(res.status).toBe(400)
    expect(res.body.success).toBe(false)
    expect(res.body.errors[0].message).toBe('Invalid file type.')
  })

  it('returns 422 when no face detected', async () => {
    vi.mocked(detectFaceInImage).mockResolvedValue({
      errors: [{ type: 'face-detection', message: 'No face detected. Please upload an image with exactly one face.' }],
    })

    const res = await request(buildApp())
      .post('/api/detect')
      .attach('image', fakeJpeg, { filename: 'photo.jpg', contentType: 'image/jpeg' })

    expect(res.status).toBe(422)
    expect(res.body.success).toBe(false)
    expect(res.body.errors[0].type).toBe('face-detection')
  })

  it('returns 415 when an unsupported file type is uploaded', async () => {
    const res = await request(buildApp())
      .post('/api/detect')
      .attach('image', Buffer.from('not an image'), { filename: 'doc.pdf', contentType: 'application/pdf' })

    expect(res.status).toBe(415)
    expect(res.body.success).toBe(false)
  })

  it('includes warnings when present', async () => {
    vi.mocked(detectFaceInImage).mockResolvedValue({
      imageWidth: 400,
      imageHeight: 300,
      face: { x: 50, y: 40, width: 100, height: 120 },
      warnings: ['Image was scaled down.'],
    })

    const res = await request(buildApp())
      .post('/api/detect')
      .attach('image', fakeJpeg, { filename: 'photo.jpg', contentType: 'image/jpeg' })

    expect(res.status).toBe(200)
    expect(res.body.warnings).toContain('Image was scaled down.')
  })
})
