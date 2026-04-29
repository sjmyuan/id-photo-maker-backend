import * as ort from 'onnxruntime-node'
import sharp from 'sharp'

export interface U2NetModel {
  session: ort.InferenceSession
  status: 'loaded' | 'error'
}

/**
 * Load U2Net ONNX model from a local file path.
 */
export async function loadU2NetModel(modelPath: string): Promise<U2NetModel> {
  const session = await ort.InferenceSession.create(modelPath)
  return { session, status: 'loaded' }
}

/**
 * Preprocess an image buffer for U2Net inference.
 * Resizes to 320×320, normalises using ImageNet mean/std, returns a float32 tensor.
 */
async function preprocessImage(
  imageBuffer: Buffer,
): Promise<{ tensor: ort.Tensor; originalWidth: number; originalHeight: number }> {
  const TARGET = 320
  const mean = [0.485, 0.456, 0.406]
  const std  = [0.229, 0.224, 0.225]

  const metadata = await sharp(imageBuffer).metadata()
  const originalWidth  = metadata.width  ?? 0
  const originalHeight = metadata.height ?? 0

  // Resize to 320×320, output raw RGB (3 channels)
  const { data } = await sharp(imageBuffer)
    .resize(TARGET, TARGET, { fit: 'fill', kernel: sharp.kernel.lanczos3 })
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  // Find max pixel value for initial per-channel normalisation
  let maxVal = 0
  for (let i = 0; i < data.length; i++) {
    if (data[i] > maxVal) maxVal = data[i]
  }
  maxVal = Math.max(maxVal, 1e-6)

  // Build CHW float32 tensor [1, 3, 320, 320]
  const pixels     = TARGET * TARGET
  const normalized = new Float32Array(3 * pixels)

  for (let i = 0; i < pixels; i++) {
    const r = data[i * 3]     / maxVal
    const g = data[i * 3 + 1] / maxVal
    const b = data[i * 3 + 2] / maxVal

    normalized[i]               = (r - mean[0]) / std[0]
    normalized[pixels     + i]  = (g - mean[1]) / std[1]
    normalized[2 * pixels + i]  = (b - mean[2]) / std[2]
  }

  const tensor = new ort.Tensor('float32', normalized, [1, 3, TARGET, TARGET])
  return { tensor, originalWidth, originalHeight }
}

/**
 * Postprocess U2Net output mask:
 * 1. Min-max normalise float32 mask → [0, 1]
 * 2. Resize mask to original image dimensions
 * 3. Apply as alpha channel to the original image → PNG with transparent background
 */
async function postprocessOutput(
  maskData: Float32Array,
  maskWidth: number,
  maskHeight: number,
  originalBuffer: Buffer,
  originalWidth: number,
  originalHeight: number,
): Promise<Buffer> {
  // Step 1: min-max normalise
  let minVal = Infinity
  let maxVal = -Infinity
  for (let i = 0; i < maskData.length; i++) {
    if (maskData[i] < minVal) minVal = maskData[i]
    if (maskData[i] > maxVal) maxVal = maskData[i]
  }

  const range = maxVal - minVal
  const maskUint8 = new Uint8Array(maskData.length)
  if (range > 0) {
    for (let i = 0; i < maskData.length; i++) {
      maskUint8[i] = Math.round(((maskData[i] - minVal) / range) * 255)
    }
  } else {
    maskUint8.fill(255)
  }

  // Step 2: resize mask to original image dimensions (single channel)
  const resizedMask = await sharp(Buffer.from(maskUint8.buffer), {
    raw: { width: maskWidth, height: maskHeight, channels: 1 },
  })
    .resize(originalWidth, originalHeight, { kernel: sharp.kernel.lanczos3 })
    .raw()
    .toBuffer()

  // Step 3: get original as raw RGB (3 channels)
  const origRGB = await sharp(originalBuffer)
    .removeAlpha()
    .raw()
    .toBuffer()

  // Combine RGB + mask as alpha into an RGBA buffer
  const rgbaData = Buffer.alloc(originalWidth * originalHeight * 4)
  for (let i = 0; i < originalWidth * originalHeight; i++) {
    rgbaData[i * 4]     = origRGB[i * 3]
    rgbaData[i * 4 + 1] = origRGB[i * 3 + 1]
    rgbaData[i * 4 + 2] = origRGB[i * 3 + 2]
    rgbaData[i * 4 + 3] = resizedMask[i]
  }

  return sharp(rgbaData, {
    raw: { width: originalWidth, height: originalHeight, channels: 4 },
  })
    .png()
    .toBuffer()
}

/**
 * Remove the background from an image buffer using the U2Net model.
 * Returns a PNG buffer with a transparent background.
 */
export async function removeBackground(
  imageBuffer: Buffer,
  model: U2NetModel,
): Promise<Buffer> {
  const { tensor, originalWidth, originalHeight } = await preprocessImage(imageBuffer)

  const inputName = model.session.inputNames[0]
  const feeds: Record<string, ort.Tensor> = { [inputName]: tensor }
  const results = await model.session.run(feeds)

  const outputName   = model.session.outputNames[0]
  const outputTensor = results[outputName]

  const [, , maskHeight, maskWidth] = outputTensor.dims
  const fullData   = outputTensor.data as Float32Array
  const channelSize = (maskHeight as number) * (maskWidth as number)

  // U2Net output: [1, C, H, W] — take channel 0
  const maskData = fullData.subarray(0, channelSize)

  return postprocessOutput(
    maskData,
    maskWidth as number,
    maskHeight as number,
    imageBuffer,
    originalWidth,
    originalHeight,
  )
}
