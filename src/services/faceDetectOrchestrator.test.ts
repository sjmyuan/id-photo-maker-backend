import { describe, it, expect, vi, beforeEach } from 'vitest'
import type { FaceDetectionModel } from './faceDetectionService.js'

// Mock all service dependencies to keep tests fast and deterministic
vi.mock('./imageValidation.js', () => ({
  validateImageBuffer: vi.fn(),
}))
vi.mock('./imageScaling.js', () => ({
  scaleImageToTarget: vi.fn(),
}))
vi.mock('./faceDetectionService.js', () => ({
  detectFacesInBuffer: vi.fn(),
}))

import { validateImageBuffer } from './imageValidation.js'
import { scaleImageToTarget } from './imageScaling.js'
import { detectFacesInBuffer } from './faceDetectionService.js'
import { detectFaceInImage } from './faceDetectOrchestrator.js'

const mockModel = {} as FaceDetectionModel
const validBuffer = Buffer.from('fake-image')
const validMime = 'image/jpeg'

const validationOk = {
  isValid: true,
  needsScaling: false,
  fileSize: 100,
  dimensions: { width: 800, height: 600 },
  errors: [],
  warnings: [],
}

const oneFace = {
  faces: [{ x: 100, y: 80, width: 200, height: 250 }],
}

beforeEach(() => {
  vi.resetAllMocks()
})

describe('detectFaceInImage', () => {
  it('returns imageWidth, imageHeight and face on success', async () => {
    vi.mocked(validateImageBuffer).mockResolvedValue(validationOk)
    vi.mocked(detectFacesInBuffer).mockResolvedValue(oneFace)

    const result = await detectFaceInImage({
      imageBuffer: validBuffer,
      mimeType: validMime,
      faceDetectionModel: mockModel,
    })

    expect(result.errors).toBeUndefined()
    expect(result.imageWidth).toBe(800)
    expect(result.imageHeight).toBe(600)
    expect(result.face).toEqual({ x: 100, y: 80, width: 200, height: 250 })
  })

  it('scales image when validation says needsScaling', async () => {
    const scaledBuffer = Buffer.from('scaled')
    vi.mocked(validateImageBuffer).mockResolvedValue({ ...validationOk, needsScaling: true })
    vi.mocked(scaleImageToTarget).mockResolvedValue(scaledBuffer)
    vi.mocked(detectFacesInBuffer).mockResolvedValue(oneFace)

    await detectFaceInImage({
      imageBuffer: validBuffer,
      mimeType: validMime,
      faceDetectionModel: mockModel,
    })

    expect(scaleImageToTarget).toHaveBeenCalledWith(validBuffer)
    expect(detectFacesInBuffer).toHaveBeenCalledWith(mockModel, scaledBuffer)
  })

  it('returns validation errors when image is invalid', async () => {
    vi.mocked(validateImageBuffer).mockResolvedValue({
      ...validationOk,
      isValid: false,
      errors: ['Invalid file type.'],
    })

    const result = await detectFaceInImage({
      imageBuffer: validBuffer,
      mimeType: 'application/pdf',
      faceDetectionModel: mockModel,
    })

    expect(result.errors).toEqual([{ type: 'validation', message: 'Invalid file type.' }])
    expect(result.face).toBeUndefined()
  })

  it('returns face-detection error when no face found', async () => {
    vi.mocked(validateImageBuffer).mockResolvedValue(validationOk)
    vi.mocked(detectFacesInBuffer).mockResolvedValue({ faces: [] })

    const result = await detectFaceInImage({
      imageBuffer: validBuffer,
      mimeType: validMime,
      faceDetectionModel: mockModel,
    })

    expect(result.errors).toEqual([
      { type: 'face-detection', message: 'No face detected. Please upload an image with exactly one face.' },
    ])
  })

  it('returns face-detection error when multiple faces found', async () => {
    vi.mocked(validateImageBuffer).mockResolvedValue(validationOk)
    vi.mocked(detectFacesInBuffer).mockResolvedValue({
      faces: [
        { x: 10, y: 10, width: 100, height: 100 },
        { x: 200, y: 10, width: 100, height: 100 },
      ],
    })

    const result = await detectFaceInImage({
      imageBuffer: validBuffer,
      mimeType: validMime,
      faceDetectionModel: mockModel,
    })

    expect(result.errors).toEqual([
      { type: 'face-detection', message: 'Multiple faces detected. Please upload an image with exactly one face.' },
    ])
  })

  it('propagates validation warnings', async () => {
    vi.mocked(validateImageBuffer).mockResolvedValue({
      ...validationOk,
      warnings: ['Image is large, consider resizing.'],
    })
    vi.mocked(detectFacesInBuffer).mockResolvedValue(oneFace)

    const result = await detectFaceInImage({
      imageBuffer: validBuffer,
      mimeType: validMime,
      faceDetectionModel: mockModel,
    })

    expect(result.warnings).toContain('Image is large, consider resizing.')
  })
})
