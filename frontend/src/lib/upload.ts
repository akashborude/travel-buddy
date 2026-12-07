import { apiUrl } from './api'
import type { MediaItem } from './types'

export interface UploadTarget {
  batchId?: number | null
  trekId?: number | null
  caption?: string
}

/**
 * Upload photos/videos to the Photo Library.
 * The backend decides where they go (Cloudinary in production, local disk in development).
 */
export function uploadMedia(files: File[], target: UploadTarget = {}, onProgress?: (pct: number) => void): Promise<MediaItem[]> {
  const form = new FormData()
  for (const file of files) form.append('files', file)
  if (target.batchId) form.append('batch_id', String(target.batchId))
  if (target.trekId) form.append('trek_id', String(target.trekId))
  if (target.caption) form.append('caption', target.caption)

  return new Promise((resolve, reject) => {
    const xhr = new XMLHttpRequest()
    xhr.open('POST', apiUrl('/admin/media/upload'))
    xhr.withCredentials = true
    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable && onProgress) onProgress(Math.round((e.loaded / e.total) * 100))
    }
    xhr.onload = () => {
      let body: unknown = null
      try {
        body = JSON.parse(xhr.responseText)
      } catch {
        /* non-JSON error page */
      }
      if (xhr.status >= 200 && xhr.status < 300) resolve(body as MediaItem[])
      else {
        const detail = body && typeof body === 'object' && 'detail' in body ? String((body as { detail: unknown }).detail) : ''
        reject(new Error(detail || `Upload failed (${xhr.status})`))
      }
    }
    xhr.onerror = () => reject(new Error('Upload failed - check your connection'))
    xhr.send(form)
  })
}

export const ACCEPTED_UPLOADS = 'image/jpeg,image/png,image/webp,image/gif,image/heic,image/heif,image/avif,video/mp4,video/quicktime,video/webm'
