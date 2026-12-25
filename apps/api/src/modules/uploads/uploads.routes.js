import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { Router } from 'express';
import { z } from 'zod';
import { authenticate } from '../../middleware/auth.js';
import { validate } from '../../middleware/validate.js';
import { ApiError } from '../../utils/ApiError.js';
import { wrap } from '../../utils/asyncHandler.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
export const UPLOADS_DIR = path.resolve(__dirname, '../../../uploads');

const MIME_TO_EXT = {
  'image/jpeg': 'jpg',
  'image/jpg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};

const uploadJsonSchema = z.object({
  dataUrl: z.string().min(10, 'Image data is required'),
  filename: z.string().max(120).optional(),
});

const router = Router();
router.use(authenticate);

/**
 * Upload an image to Cloudinary (when configured) or local disk fallback, returning a CDN/HTTP URL.
 * Never stores base64 in PostgreSQL.
 */
router.post('/image', validate({ body: uploadJsonSchema }), wrap(async (req, res) => {
  const { dataUrl } = req.body;
  const match = /^data:(image\/[a-zA-Z0-9+.-]+);base64,(.+)$/.exec(dataUrl);
  if (!match) {
    throw new ApiError(400, 'INVALID_IMAGE', 'Expected a valid base64 image data URL');
  }
  const mime = match[1].toLowerCase();
  const ext = MIME_TO_EXT[mime];
  if (!ext) {
    throw new ApiError(400, 'UNSUPPORTED_IMAGE_TYPE', 'Supported image formats: JPEG, PNG, WebP, GIF');
  }

  const buffer = Buffer.from(match[2], 'base64');
  if (buffer.byteLength > 5 * 1024 * 1024) {
    throw new ApiError(413, 'IMAGE_TOO_LARGE', 'Image must be 5 MB or smaller');
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME;
  const apiKey = process.env.CLOUDINARY_API_KEY;
  const apiSecret = process.env.CLOUDINARY_API_SECRET;

  if (cloudName && apiKey && apiSecret) {
    const timestamp = Math.floor(Date.now() / 1000);
    const folder = 'fleetcart';
    const signaturePayload = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
    const signature = crypto.createHash('sha1').update(signaturePayload).digest('hex');

    const form = new FormData();
    form.append('file', dataUrl);
    form.append('api_key', apiKey);
    form.append('timestamp', String(timestamp));
    form.append('folder', folder);
    form.append('signature', signature);

    const resp = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
      method: 'POST',
      body: form,
    });
    const json = await resp.json();
    if (!resp.ok || !json.secure_url) {
      throw new ApiError(502, 'UPLOAD_FAILED', json.error?.message || 'Cloudinary upload failed');
    }
    return res.status(201).json({
      success: true,
      data: { url: json.secure_url, storage: 'cloudinary' },
    });
  }

  await fs.mkdir(UPLOADS_DIR, { recursive: true });
  const id = crypto.randomUUID();
  const fileName = `${id}.${ext}`;
  await fs.writeFile(path.join(UPLOADS_DIR, fileName), buffer);

  const origin = `${req.protocol}://${req.get('host')}`;
  return res.status(201).json({
    success: true,
    data: {
      url: `${origin}/uploads/${fileName}`,
      storage: 'local',
    },
  });
}));

export default router;
