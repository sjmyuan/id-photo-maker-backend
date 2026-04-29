// Register TensorFlow.js Node.js backend (native bindings, much faster than CPU-only).
// This must be imported before @tensorflow-models/face-detection.
import '@tensorflow/tfjs-node'
import * as tf from '@tensorflow/tfjs-core'
import * as faceDetection from '@tensorflow-models/face-detection'
import sharp from 'sharp'
import { type FaceBox } from '../utils/cropAreaCalculation.js'

export { type FaceBox }

export interface FaceDetectionModel {
  detector: faceDetection.FaceDetector
  status: 'loaded' | 'error'
}

export interface FaceDetectionResult {
  faces: FaceBox[]
  error?: 'no-face-detected' | 'multiple-faces-detected'
}

/**
 * Load TensorFlow.js face detection model from a local model.json path.
 * @param modelJsonPath Absolute path to model.json (e.g. /path/to/model.json)
 */
export async function loadFaceDetectionModel(
  modelJsonPath: string,
): Promise<FaceDetectionModel> {
  const detector = await faceDetection.createDetector(
    faceDetection.SupportedModels.MediaPipeFaceDetector,
    {
      runtime: 'tfjs',
      // file:// URI lets tfjs-node load from the local filesystem
      detectorModelUrl: `file://${modelJsonPath}`,
    },
  )

  return { detector, status: 'loaded' }
}

/**
 * Detect faces in an image buffer.
 * Converts the buffer to a tf.Tensor3D so the model can run in Node.js.
 */
export async function detectFacesInBuffer(
  model: FaceDetectionModel,
  imageBuffer: Buffer,
): Promise<FaceDetectionResult> {
  const { data, info } = await sharp(imageBuffer)
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true })

  const tensor = tf.tensor3d(
    new Uint8Array(data.buffer, data.byteOffset, data.byteLength),
    [info.height, info.width, 3],
  )

  let predictions: faceDetection.Face[]
  try {
    // tf.Tensor3D is a valid FaceDetectorInput; cast needed because
    // @tensorflow-models/face-detection includes DOM types in its union.
    predictions = await model.detector.estimateFaces(tensor as unknown as faceDetection.FaceDetectorInput)
  } finally {
    tensor.dispose()
  }

  const faces: FaceBox[] = predictions.map((p) => ({
    x:      Math.round(p.box.xMin),
    y:      Math.round(p.box.yMin),
    width:  Math.round(p.box.width),
    height: Math.round(p.box.height),
  }))

  let error: FaceDetectionResult['error']
  if (faces.length === 0) {
    error = 'no-face-detected'
  } else if (faces.length > 1) {
    error = 'multiple-faces-detected'
  }

  return { faces, error }
}


