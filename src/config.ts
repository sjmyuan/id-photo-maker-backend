import path from 'path'

function resolveModelPath(envKey: string, fallback: string): string {
  const raw = process.env[envKey] ?? fallback
  return path.isAbsolute(raw) ? raw : path.resolve(process.cwd(), raw)
}

export const config = {
  port: parseInt(process.env.PORT ?? '3000', 10),

  corsOrigin: process.env.CORS_ORIGIN
    ? process.env.CORS_ORIGIN.split(',').map((o) => o.trim())
    : '*',

  /** Soft threshold (10 MB): images above this are scaled down before processing. */
  maxFileSizeBytes:
    parseInt(process.env.MAX_FILE_SIZE_MB ?? '10', 10) * 1024 * 1024,

  /** Hard upload limit (50 MB): multer rejects anything above this with 413. */
  maxUploadSizeBytes:
    parseInt(process.env.MAX_UPLOAD_SIZE_MB ?? '50', 10) * 1024 * 1024,

  models: {
    u2netPath: resolveModelPath(
      'MODEL_U2NET_PATH',
      '../id-photo-maker/public/u2net.onnx',
    ),
    faceDetectionPath: resolveModelPath(
      'MODEL_FACE_DETECTION_PATH',
      '../id-photo-maker/public/face-detection-models/model.json',
    ),
  },
} as const
