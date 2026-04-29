import sharp from 'sharp'

export interface ValidationResult {
  isValid: boolean
  fileSize: number
  needsScaling: boolean
  dimensions: { width: number; height: number }
  errors: string[]
  warnings: string[]
}

const VALID_MIME_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_FILE_SIZE = 10 * 1024 * 1024 // 10 MB

/**
 * Validates an image buffer for size, format, and readability.
 */
export async function validateImageBuffer(
  buffer: Buffer,
  mimeType: string,
): Promise<ValidationResult> {
  const errors: string[] = []
  const warnings: string[] = []

  if (!VALID_MIME_TYPES.has(mimeType)) {
    errors.push('Invalid file type. Only JPEG, PNG, and WebP are supported.')
    return {
      isValid: false,
      fileSize: buffer.length,
      needsScaling: false,
      dimensions: { width: 0, height: 0 },
      errors,
      warnings,
    }
  }

  const needsScaling = buffer.length > MAX_FILE_SIZE
  if (needsScaling) {
    warnings.push('File size exceeds 10 MB. Image will be automatically scaled down.')
  }

  try {
    const metadata = await sharp(buffer).metadata()
    const width  = metadata.width  ?? 0
    const height = metadata.height ?? 0

    return {
      isValid: true,
      fileSize: buffer.length,
      needsScaling,
      dimensions: { width, height },
      errors,
      warnings,
    }
  } catch {
    errors.push('Failed to read image file.')
    return {
      isValid: false,
      fileSize: buffer.length,
      needsScaling: false,
      dimensions: { width: 0, height: 0 },
      errors,
      warnings,
    }
  }
}
