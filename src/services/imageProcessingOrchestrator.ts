import sharp from 'sharp'
import { validateImageBuffer } from './imageValidation.js'
import { scaleImageToTarget } from './imageScaling.js'
import { type U2NetModel, removeBackground } from './u2netService.js'
import { type FaceDetectionModel, detectFacesInBuffer } from './faceDetectionService.js'
import { calculateInitialCropArea, type CropArea } from '../utils/cropAreaCalculation.js'
import { calculateDPI } from '../utils/dpiCalculation.js'
import { generateExactCrop } from './exactCropService.js'
import { generatePrintLayout } from './printLayoutService.js'
import type { SizeOption, PaperMargins } from '../types/index.js'

export interface ProcessingResult {
  idPhotoBuffer: Buffer
  printLayoutBuffer: Buffer
}

export interface ProcessingError {
  type: 'validation' | 'face-detection' | 'dpi' | 'matting' | 'processing'
  message: string
}

export interface ProcessingOptions {
  imageBuffer: Buffer
  mimeType: string
  selectedSize: SizeOption
  backgroundColor: string
  paperType: '6-inch' | 'a4'
  margins: PaperMargins
  u2netModel: U2NetModel
  faceDetectionModel: FaceDetectionModel
  requiredDPI?: number
}

export interface OrchestratorResult {
  result?: ProcessingResult
  errors?: ProcessingError[]
  warnings?: string[]
}

export async function processImage(options: ProcessingOptions): Promise<OrchestratorResult> {
  const {
    imageBuffer: rawBuffer,
    mimeType,
    selectedSize,
    backgroundColor,
    paperType,
    margins,
    u2netModel,
    faceDetectionModel,
    requiredDPI = 300,
  } = options

  const warnings: string[] = []

  try {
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

    // Step 4: Calculate crop area
    const face = faceResult.faces[0]
    const metadata = await sharp(imageBuffer).metadata()
    const imgWidth  = metadata.width  ?? 0
    const imgHeight = metadata.height ?? 0

    const cropArea: CropArea = calculateInitialCropArea(
      face,
      selectedSize.aspectRatio,
      imgWidth,
      imgHeight,
    )

    // Step 5: Validate DPI
    const dpiResult = calculateDPI(
      cropArea.width,
      cropArea.height,
      selectedSize.physicalWidth,
      selectedSize.physicalHeight,
    )

    if (dpiResult.minDPI < requiredDPI) {
      return {
        errors: [{
          type: 'dpi',
          message:
            `DPI requirement (${requiredDPI} DPI) cannot be met. ` +
            `Calculated DPI: ${Math.round(dpiResult.minDPI)}. ` +
            `Please upload a higher-resolution image.`,
        }],
        warnings,
      }
    }

    // Step 6: Crop to face area
    const croppedBuffer = await sharp(imageBuffer)
      .extract({
        left:   Math.max(0, Math.round(cropArea.x)),
        top:    Math.max(0, Math.round(cropArea.y)),
        width:  Math.round(cropArea.width),
        height: Math.round(cropArea.height),
      })
      .toBuffer()

    // Step 7: Background removal via U2Net
    const transparentBuffer = await removeBackground(croppedBuffer, u2netModel)

    // Step 8: Exact crop to final pixel dimensions
    // The transparent buffer already contains just the cropped face area;
    // we resize it to the exact target pixel size.
    const { width: transW, height: transH } = await sharp(transparentBuffer).metadata()
    const exactBuffer = await generateExactCrop(
      transparentBuffer,
      { x: 0, y: 0, width: transW!, height: transH! },
      selectedSize.physicalWidth,
      selectedSize.physicalHeight,
      requiredDPI,
    )

    // Step 9: Apply background colour (composite transparent subject over solid colour)
    const { width: photoW, height: photoH } = await sharp(exactBuffer).metadata()
    const bgColor = hexToRgb(backgroundColor)

    const backgroundBuffer = await sharp({
      create: {
        width:    photoW!,
        height:   photoH!,
        channels: 3,
        background: bgColor,
      },
    }).png().toBuffer()

    const idPhotoBuffer = await sharp(backgroundBuffer)
      .composite([{ input: exactBuffer, blend: 'over' }])
      .png()
      .toBuffer()

    // Step 10: Print layout
    const printLayoutBuffer = await generatePrintLayout(
      idPhotoBuffer,
      { widthMm: selectedSize.physicalWidth, heightMm: selectedSize.physicalHeight },
      paperType,
      requiredDPI,
      margins,
    )

    return { result: { idPhotoBuffer, printLayoutBuffer }, warnings }
  } catch (error) {
    return {
      errors: [{
        type: 'processing',
        message: error instanceof Error ? error.message : 'Processing failed',
      }],
      warnings,
    }
  }
}

/** Parse a hex colour string (#RRGGBB or #RGB) to {r, g, b}. */
function hexToRgb(hex: string): { r: number; g: number; b: number } {
  const clean = hex.replace('#', '')
  if (clean.length === 3) {
    return {
      r: parseInt(clean[0] + clean[0], 16),
      g: parseInt(clean[1] + clean[1], 16),
      b: parseInt(clean[2] + clean[2], 16),
    }
  }
  return {
    r: parseInt(clean.slice(0, 2), 16),
    g: parseInt(clean.slice(2, 4), 16),
    b: parseInt(clean.slice(4, 6), 16),
  }
}
