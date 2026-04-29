import sharp from 'sharp'
import type { OverlayOptions } from 'sharp'
import { calculateLayout, type PhotoSize } from '../utils/layoutCalculation.js'
import type { PaperMargins } from '../types/index.js'

/**
 * Generate a high-resolution print-ready layout PNG with multiple ID photos arranged in a grid.
 */
export async function generatePrintLayout(
  photoBuffer: Buffer,
  photoSize: PhotoSize,
  paperType: '6-inch' | 'a4',
  dpi: number = 300,
  margins?: PaperMargins,
): Promise<Buffer> {
  const layout = calculateLayout(paperType, photoSize, dpi, margins)

  const offsetX = layout.printerMargins?.leftPx ?? 0
  const offsetY = layout.printerMargins?.topPx  ?? 0

  const canvasWidth  = layout.printerMargins
    ? layout.paperWidthPx  - layout.printerMargins.leftPx - layout.printerMargins.rightPx
    : layout.paperWidthPx
  const canvasHeight = layout.printerMargins
    ? layout.paperHeightPx - layout.printerMargins.topPx  - layout.printerMargins.bottomPx
    : layout.paperHeightPx

  // Resize the source photo once to the target cell size
  const resizedPhoto = await sharp(photoBuffer)
    .resize(
      Math.round(layout.photoWidthPx),
      Math.round(layout.photoHeightPx),
      { fit: 'fill', kernel: sharp.kernel.lanczos3 },
    )
    .png()
    .toBuffer()

  // Build composite list — all positions in one pass
  const composites: OverlayOptions[] = []
  for (let row = 0; row < layout.photosPerColumn; row++) {
    for (let col = 0; col < layout.photosPerRow; col++) {
      const left = Math.round(layout.marginLeftPx - offsetX + col * (layout.photoWidthPx + layout.horizontalSpacingPx))
      const top  = Math.round(layout.marginTopPx  - offsetY + row * (layout.photoHeightPx + layout.verticalSpacingPx))
      composites.push({ input: resizedPhoto, left, top })
    }
  }

  // Create white background and composite all photos in one operation
  const background = await sharp({
    create: {
      width:      Math.round(canvasWidth),
      height:     Math.round(canvasHeight),
      channels:   3,
      background: { r: 255, g: 255, b: 255 },
    },
  })
    .png()
    .toBuffer()

  return sharp(background)
    .composite(composites)
    .png()
    .toBuffer()
}
