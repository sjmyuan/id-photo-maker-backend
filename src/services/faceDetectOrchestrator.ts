import { validateImageBuffer } from './imageValidation.js'
import { scaleImageToTarget } from './imageScaling.js'
import { type FaceDetectionModel, detectFacesInBuffer } from './faceDetectionService.js'
import type { FaceBox } from '../utils/cropAreaCalculation.js'

export interface DetectFaceOptions {
  imageBuffer: Buffer
  mimeType: string
  faceDetectionModel: FaceDetectionModel
}

export interface DetectFaceError {
  type: 'validation' | 'face-detection'
  message: string
}

export interface DetectFaceResult {
  imageWidth?: number
  imageHeight?: number
  face?: FaceBox
  errors?: DetectFaceError[]
  warnings?: string[]
}

/**
 * Validate an image, run face detection, and return the detected face bounding box
 * along with the image dimensions — suitable for a "detect" pre-flight endpoint.
 */
export async function detectFaceInImage(options: DetectFaceOptions): Promise<DetectFaceResult> {
  const { imageBuffer: rawBuffer, mimeType, faceDetectionModel } = options

  const warnings: string[] = []

  // Step 1: Validate
  const validation = await validateImageBuffer(rawBuffer, mimeType)
  if (!validation.isValid) {
    return { errors: validation.errors.map((msg) => ({ type: 'validation' as const, message: msg })) }
  }
  warnings.push(...validation.warnings)

  // Step 2: Scale down if needed
  const imageBuffer = validation.needsScaling
    ? await scaleImageToTarget(rawBuffer)
    : rawBuffer

  // Step 3: Face detection
  const faceResult = await detectFacesInBuffer(faceDetectionModel, imageBuffer)

  if (faceResult.faces.length === 0) {
    return {
      errors: [{ type: 'face-detection', message: 'No face detected. Please upload an image with exactly one face.' }],
      warnings,
    }
  }

  if (faceResult.faces.length > 1) {
    return {
      errors: [{ type: 'face-detection', message: 'Multiple faces detected. Please upload an image with exactly one face.' }],
      warnings,
    }
  }

  return {
    imageWidth:  validation.dimensions.width,
    imageHeight: validation.dimensions.height,
    face:        faceResult.faces[0],
    warnings: warnings.length > 0 ? warnings : undefined,
  }
}
