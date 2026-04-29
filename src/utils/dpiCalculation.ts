export interface DPIResult {
  widthDPI: number
  heightDPI: number
  minDPI: number
}

/**
 * Calculate DPI based on crop area pixel dimensions and physical size in millimetres.
 * Formula: DPI = (pixels / mm) * 25.4
 */
export function calculateDPI(
  widthPx: number,
  heightPx: number,
  widthMm: number,
  heightMm: number,
): DPIResult {
  const MM_PER_INCH = 25.4
  const widthDPI = (widthPx / widthMm) * MM_PER_INCH
  const heightDPI = (heightPx / heightMm) * MM_PER_INCH
  const minDPI = Math.min(widthDPI, heightDPI)
  return { widthDPI, heightDPI, minDPI }
}
