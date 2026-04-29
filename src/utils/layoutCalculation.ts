import type { PaperMargins } from '../types/index.js'

export interface PhotoSize {
  widthMm: number
  heightMm: number
}

export interface LayoutResult {
  paperType: '6-inch' | 'a4'
  paperWidthPx: number
  paperHeightPx: number
  photoWidthPx: number
  photoHeightPx: number
  photosPerRow: number
  photosPerColumn: number
  totalPhotos: number
  horizontalSpacingPx: number
  verticalSpacingPx: number
  marginLeftPx: number
  marginTopPx: number
  printerMargins?: {
    topPx: number
    bottomPx: number
    leftPx: number
    rightPx: number
  }
}

interface PaperType {
  id: '6-inch' | 'a4'
  /** Physical width in millimetres */
  widthMm: number
  /** Physical height in millimetres */
  heightMm: number
}

// 6-inch photo paper: 4" × 6" (101.6 mm × 152.4 mm)
// A4 paper: 210 mm × 297 mm
const PAPER_TYPES: Record<'6-inch' | 'a4', PaperType> = {
  '6-inch': { id: '6-inch', widthMm: 101.6, heightMm: 152.4 },
  'a4':     { id: 'a4',     widthMm: 210,   heightMm: 297   },
}

export function mmToPixels(mm: number, dpi: number): number {
  return (mm * dpi) / 25.4
}

export function calculateLayout(
  paperTypeId: '6-inch' | 'a4',
  photoSize: PhotoSize,
  dpi: number = 300,
  margins?: PaperMargins,
): LayoutResult {
  const paperType = PAPER_TYPES[paperTypeId]

  const paperWidthPxCalc  = Math.round(mmToPixels(paperType.widthMm,  dpi))
  const paperHeightPxCalc = Math.round(mmToPixels(paperType.heightMm, dpi))

  const photoWidthPx  = mmToPixels(photoSize.widthMm,  dpi)
  const photoHeightPx = mmToPixels(photoSize.heightMm, dpi)

  const printerMargins = margins
    ? {
        topPx:    mmToPixels(margins.top,    dpi),
        bottomPx: mmToPixels(margins.bottom, dpi),
        leftPx:   mmToPixels(margins.left,   dpi),
        rightPx:  mmToPixels(margins.right,  dpi),
      }
    : { topPx: 0, bottomPx: 0, leftPx: 0, rightPx: 0 }

  const printableWidthPx  = paperWidthPxCalc  - printerMargins.leftPx  - printerMargins.rightPx
  const printableHeightPx = paperHeightPxCalc - printerMargins.topPx   - printerMargins.bottomPx

  const minSpacingPx = mmToPixels(5, dpi)

  const photosPerRow    = Math.max(1, Math.floor(printableWidthPx  / (photoWidthPx  + minSpacingPx)))
  const photosPerColumn = Math.max(1, Math.floor(printableHeightPx / (photoHeightPx + minSpacingPx)))

  const horizontalSpacingPx = photosPerRow > 1
    ? (printableWidthPx  - photosPerRow    * photoWidthPx)  / (photosPerRow    + 1)
    : 0
  const verticalSpacingPx   = photosPerColumn > 1
    ? (printableHeightPx - photosPerColumn * photoHeightPx) / (photosPerColumn + 1)
    : 0

  const layoutMarginLeftPx = photosPerRow    === 1 ? (printableWidthPx  - photoWidthPx)  / 2 : horizontalSpacingPx
  const layoutMarginTopPx  = photosPerColumn === 1 ? (printableHeightPx - photoHeightPx) / 2 : verticalSpacingPx

  const marginLeftPx = printerMargins.leftPx + layoutMarginLeftPx
  const marginTopPx  = printerMargins.topPx  + layoutMarginTopPx

  return {
    paperType: paperTypeId,
    paperWidthPx:  paperWidthPxCalc,
    paperHeightPx: paperHeightPxCalc,
    photoWidthPx,
    photoHeightPx,
    photosPerRow,
    photosPerColumn,
    totalPhotos: photosPerRow * photosPerColumn,
    horizontalSpacingPx,
    verticalSpacingPx,
    marginLeftPx,
    marginTopPx,
    printerMargins: margins ? printerMargins : undefined,
  }
}
