import { Router, type Request, type Response, type NextFunction } from 'express'
import multer from 'multer'
import { config } from '../config.js'
import type { FaceDetectionModel } from '../services/faceDetectionService.js'
import { detectFaceInImage } from '../services/faceDetectOrchestrator.js'

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: config.maxUploadSizeBytes },
  fileFilter(_req, file, cb) {
    const allowed = ['image/jpeg', 'image/png', 'image/webp']
    if (allowed.includes(file.mimetype)) {
      cb(null, true)
    } else {
      cb(new Error('Invalid file type. Only JPEG, PNG, and WebP are supported.'))
    }
  },
})

export function createDetectRouter(faceDetectionModel: FaceDetectionModel): Router {
  const router = Router()

  router.post(
    '/detect',
    upload.single('image'),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
        if (!req.file) {
          res.status(400).json({ success: false, errors: [{ type: 'validation', message: 'No image file uploaded.' }] })
          return
        }

        const result = await detectFaceInImage({
          imageBuffer: req.file.buffer,
          mimeType: req.file.mimetype,
          faceDetectionModel,
        })

        if (result.errors && result.errors.length > 0) {
          const hasFaceError = result.errors.some((e) => e.type === 'face-detection')
          const status = hasFaceError ? 422 : 400
          res.status(status).json({ success: false, errors: result.errors })
          return
        }

        res.json({
          success: true,
          imageWidth:  result.imageWidth,
          imageHeight: result.imageHeight,
          face:        result.face,
          ...(result.warnings && result.warnings.length > 0 ? { warnings: result.warnings } : {}),
        })
      } catch (err) {
        next(err)
      }
    },
  )

  // Handle multer file-type rejection (thrown in fileFilter)
  router.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
    if (err.message.startsWith('Invalid file type')) {
      res.status(415).json({ success: false, errors: [{ type: 'validation', message: err.message }] })
      return
    }
    res.status(500).json({ success: false, errors: [{ type: 'processing', message: 'Internal server error.' }] })
  })

  return router
}
