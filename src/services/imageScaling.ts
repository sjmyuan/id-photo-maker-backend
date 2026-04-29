import sharp from 'sharp'

const TARGET_MAX_SIZE_MB = 10

/**
 * Scale an image buffer down to fit within TARGET_MAX_SIZE_MB.
 * Aspect ratio is preserved. Returns the input unchanged if already small enough.
 */
export async function scaleImageToTarget(buffer: Buffer): Promise<Buffer> {
  if (buffer.length <= TARGET_MAX_SIZE_MB * 1024 * 1024) {
    return buffer
  }

  const metadata = await sharp(buffer).metadata()
  const origWidth  = metadata.width  ?? 0
  const origHeight = metadata.height ?? 0

  if (origWidth === 0 || origHeight === 0) {
    throw new Error('Cannot determine image dimensions for scaling.')
  }

  const currentSizeMB = buffer.length / (1024 * 1024)
  const sizeRatio     = TARGET_MAX_SIZE_MB / currentSizeMB
  const scaleFactor   = Math.sqrt(sizeRatio) * 0.9 // slightly aggressive to stay under limit

  const newWidth  = Math.max(1, Math.floor(origWidth  * scaleFactor))
  const newHeight = Math.max(1, Math.floor(origHeight * scaleFactor))

  return sharp(buffer)
    .resize(newWidth, newHeight, { fit: 'inside', kernel: sharp.kernel.lanczos3 })
    .toBuffer()
}
