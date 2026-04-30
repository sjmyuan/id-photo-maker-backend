import { Router, type Request, type Response, type NextFunction } from 'express'
import multer from 'multer'
import { config } from '../config.js'
import { SIZE_OPTIONS } from '../types/index.js'
import type { PaperMargins, SizeOption } from '../types/index.js'
import type { U2NetModel } from '../services/u2netService.js'
import type { FaceDetectionModel } from '../services/faceDetectionService.js'
import { processImage } from '../services/imageProcessingOrchestrator.js'

/** Shared model singletons — loaded once at startup and injected here. */
export interface Models {
  u2net: U2NetModel
  faceDetection: FaceDetectionModel
}

const PAPER_TYPES = new Set<string>(['6-inch', 'a4'])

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

export function createProcessRouter(models: Models): Router {
  const router = Router()

  router.post(
    '/process',
    upload.single('image'),
    async (req: Request, res: Response, next: NextFunction): Promise<void> => {
      try {
      // 1. Validate file presence
      if (!req.file) {
        res.status(400).json({ success: false, errors: [{ type: 'validation', message: 'No image file uploaded.' }] })
        return
      }

      // 2. Parse and validate body fields
      const { sizeId, backgroundColor, paperType, margins: marginsRaw, dpi: dpiRaw } = req.body as Record<string, string>

      const selectedSize: SizeOption | undefined = SIZE_OPTIONS.find((s) => s.id === sizeId)
      if (!selectedSize) {
        res.status(400).json({ success: false, errors: [{ type: 'validation', message: `Invalid sizeId: ${sizeId}` }] })
        return
      }

      if (!backgroundColor || !/^#([0-9A-Fa-f]{3}|[0-9A-Fa-f]{6})$/.test(backgroundColor)) {
        res.status(400).json({ success: false, errors: [{ type: 'validation', message: 'backgroundColor must be a valid hex colour (e.g. #FF0000).' }] })
        return
      }

      if (!PAPER_TYPES.has(paperType)) {
        res.status(400).json({ success: false, errors: [{ type: 'validation', message: 'paperType must be "6-inch" or "a4".' }] })
        return
      }

      let margins: PaperMargins = { top: 0, bottom: 0, left: 0, right: 0 }
      if (marginsRaw) {
        let parsed: unknown
        try {
          parsed = JSON.parse(marginsRaw)
        } catch {
          res.status(400).json({ success: false, errors: [{ type: 'validation', message: 'margins must be valid JSON.' }] })
          return
        }
        if (
          typeof parsed !== 'object' || parsed === null ||
          !('top' in parsed && 'bottom' in parsed && 'left' in parsed && 'right' in parsed) ||
          typeof (parsed as Record<string, unknown>).top    !== 'number' ||
          typeof (parsed as Record<string, unknown>).bottom !== 'number' ||
          typeof (parsed as Record<string, unknown>).left   !== 'number' ||
          typeof (parsed as Record<string, unknown>).right  !== 'number' ||
          (parsed as PaperMargins).top    < 0 ||
          (parsed as PaperMargins).bottom < 0 ||
          (parsed as PaperMargins).left   < 0 ||
          (parsed as PaperMargins).right  < 0
        ) {
          res.status(400).json({ success: false, errors: [{ type: 'validation', message: 'margins must have non-negative numeric top, bottom, left, right fields.' }] })
          return
        }
        margins = parsed as PaperMargins
      }

      const requiredDPI = dpiRaw ? parseInt(dpiRaw, 10) : 300
      if (isNaN(requiredDPI) || requiredDPI <= 0) {
        res.status(400).json({ success: false, errors: [{ type: 'validation', message: 'dpi must be a positive integer.' }] })
        return
      }

      // 3. Run the processing pipeline
      const orchestratorResult = await processImage({
        imageBuffer:      req.file.buffer,
        mimeType:         req.file.mimetype,
        selectedSize,
        backgroundColor,
        paperType:        paperType as '6-inch' | 'a4',
        margins,
        u2netModel:       models.u2net,
        faceDetectionModel: models.faceDetection,
        requiredDPI,
      })

      if (orchestratorResult.errors?.length) {
        res.status(422).json({ success: false, errors: orchestratorResult.errors })
        return
      }

      const { idPhotoBuffer, printLayoutBuffer } = orchestratorResult.result!

      res.json({
        success: true,
        warnings: orchestratorResult.warnings ?? [],
        idPhoto:     idPhotoBuffer.toString('base64'),
        printLayout: printLayoutBuffer.toString('base64'),
      })
      } catch (err) {
        next(err)
      }
    },
  )

  // Handle multer errors (file too large, wrong type) and return JSON instead of HTML
  router.use((err: Error, _req: Request, res: Response, _next: NextFunction): void => {
    if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json({
        success: false,
        errors: [{ type: 'validation', message: `File too large. Maximum allowed size is ${Math.round(config.maxUploadSizeBytes / (1024 * 1024))} MB.` }],
      })
    } else if (err.message.startsWith('Invalid file type')) {
      res.status(415).json({
        success: false,
        errors: [{ type: 'validation', message: err.message }],
      })
    } else {
      res.status(400).json({
        success: false,
        errors: [{ type: 'validation', message: err.message }],
      })
    }
  })

  return router
}
