export interface FaceBox {
  x: number
  y: number
  width: number
  height: number
}

export interface CropArea {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Calculate initial crop area based on detected face.
 * Expands to include head and shoulders for professional ID photo framing.
 * Always centres on face centre, shrinks proportionally if exceeding bounds.
 */
export function calculateInitialCropArea(
  faceBox: FaceBox,
  aspectRatio: number,
  imageWidth: number,
  imageHeight: number,
): CropArea {
  const faceWidth = faceBox.width
  const faceHeight = faceBox.height

  const faceCenterX = faceBox.x + faceWidth / 2
  const faceCenterY = faceBox.y + faceHeight / 2

  const clampedCenterX = Math.max(0, Math.min(faceCenterX, imageWidth))
  const clampedCenterY = Math.max(0, Math.min(faceCenterY, imageHeight))

  const horizontalExpansion = faceWidth * 0.4
  const verticalExpansionAbove = faceHeight * 1
  const verticalExpansionBelow = faceHeight * 0.6

  const targetWidth = faceWidth + 2 * horizontalExpansion
  const targetHeight = faceHeight + verticalExpansionAbove + verticalExpansionBelow

  let cropWidth: number
  let cropHeight: number
  const expandedAspectRatio = targetWidth / targetHeight

  if (expandedAspectRatio > aspectRatio) {
    cropWidth = targetWidth
    cropHeight = cropWidth / aspectRatio
  } else {
    cropHeight = targetHeight
    cropWidth = cropHeight * aspectRatio
  }

  let cropX = clampedCenterX - cropWidth / 2
  let cropY = clampedCenterY - cropHeight / 2

  const exceedsLeft = cropX < 0
  const exceedsRight = cropX + cropWidth > imageWidth
  const exceedsTop = cropY < 0
  const exceedsBottom = cropY + cropHeight > imageHeight

  if (exceedsLeft || exceedsRight || exceedsTop || exceedsBottom) {
    const maxWidthFromLeft = clampedCenterX * 2
    const maxWidthFromRight = (imageWidth - clampedCenterX) * 2
    const maxWidthFromCenter = Math.min(maxWidthFromLeft, maxWidthFromRight)

    const maxHeightFromTop = clampedCenterY * 2
    const maxHeightFromBottom = (imageHeight - clampedCenterY) * 2
    const maxHeightFromCenter = Math.min(maxHeightFromTop, maxHeightFromBottom)

    if (maxWidthFromCenter / aspectRatio <= maxHeightFromCenter) {
      cropWidth = maxWidthFromCenter
      cropHeight = maxWidthFromCenter / aspectRatio
    } else {
      cropHeight = maxHeightFromCenter
      cropWidth = maxHeightFromCenter * aspectRatio
    }

    cropX = clampedCenterX - cropWidth / 2
    cropY = clampedCenterY - cropHeight / 2
  }

  return { x: cropX, y: cropY, width: cropWidth, height: cropHeight }
}
