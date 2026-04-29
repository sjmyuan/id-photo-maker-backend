import sharp from 'sharp'
import type { CropArea } from '../utils/cropAreaCalculation.js'

export interface PixelDimensions {
  widthPx: number
  heightPx: number
}

const MM_PER_INCH = 25.4

export function calculateTargetPixelDimensions(
  widthMm: number,
  heightMm: number,
  dpi: number,
): PixelDimensions {
  return {
    widthPx:  Math.round((widthMm  / MM_PER_INCH) * dpi),
    heightPx: Math.round((heightMm / MM_PER_INCH) * dpi),
  }
}

/**
 * Crop a region from the source image buffer and scale it to exact pixel dimensions.
 */
export async function generateExactCrop(
  sourceBuffer: Buffer,
  cropArea: CropArea,
  widthMm: number,
  heightMm: number,
  dpi: number,
): Promise<Buffer> {
  const { widthPx, heightPx } = calculateTargetPixelDimensions(widthMm, heightMm, dpi)

  const left   = Math.max(0, Math.round(cropArea.x))
  const top    = Math.max(0, Math.round(cropArea.y))
  const width  = Math.round(cropArea.width)
  const height = Math.round(cropArea.height)

  return sharp(sourceBuffer)
    .extract({ left, top, width, height })
    .resize(widthPx, heightPx, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .png()
    .toBuffer()
}
