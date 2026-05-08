import { useRef, useState, useCallback } from 'react'
import { Upload, X, Image, AlertCircle } from 'lucide-react'
import { clsx } from 'clsx'
import Button from '../ui/Button'

interface PanoramaUploadProps {
  onUpload: (file: File) => Promise<void>
  currentImageUrl?: string | null
  className?: string
}

interface ValidationResult {
  valid: boolean
  error?: string
}

/**
 * Validate that the image is roughly equirectangular (≥ 2:1 aspect ratio)
 * and meets minimum resolution requirements.
 */
async function validatePanorama(file: File): Promise<ValidationResult> {
  return new Promise((resolve) => {
    const img = new window.Image()
    img.onload = () => {
      URL.revokeObjectURL(img.src)
      const ratio = img.width / img.height

      if (img.width < 2048) {
        resolve({
          valid: false,
          error: `Image is too small (${img.width}×${img.height}px). Minimum width is 2048px.`,
        })
        return
      }

      if (ratio < 1.8) {
        resolve({
          valid: false,
          error: `Image aspect ratio is ${ratio.toFixed(2)}:1. Panoramas must be at least 2:1 (width × height).`,
        })
        return
      }

      resolve({ valid: true })
    }
    img.onerror = () => {
      URL.revokeObjectURL(img.src)
      resolve({ valid: false, error: 'Could not read the image file.' })
    }
    img.src = URL.createObjectURL(file)
  })
}

export function PanoramaUpload({ onUpload, currentImageUrl, className }: PanoramaUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [dragOver, setDragOver] = useState(false)
  const [preview, setPreview] = useState<string | null>(null)
  const [pendingFile, setPendingFile] = useState<File | null>(null)
  const [uploading, setUploading] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [progress, setProgress] = useState(0)

  const handleFile = useCallback(async (file: File) => {
    setError(null)

    if (!file.type.startsWith('image/')) {
      setError('Please select an image file (JPEG or WebP recommended).')
      return
    }

    const validation = await validatePanorama(file)
    if (!validation.valid) {
      setError(validation.error ?? 'Invalid panorama image.')
      return
    }

    setPreview(URL.createObjectURL(file))
    setPendingFile(file)
  }, [])

  const handleDrop = useCallback(
    (e: React.DragEvent) => {
      e.preventDefault()
      setDragOver(false)
      const file = e.dataTransfer.files[0]
      if (file) handleFile(file)
    },
    [handleFile],
  )

  const handleInputChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      const file = e.target.files?.[0]
      if (file) handleFile(file)
      // Reset input so the same file can be selected again
      e.target.value = ''
    },
    [handleFile],
  )

  const handleSave = useCallback(async () => {
    if (!pendingFile) return
    setUploading(true)
    setProgress(0)

    // Simulate upload progress while Supabase uploads (no native progress API)
    const progressInterval = setInterval(() => {
      setProgress((p) => Math.min(p + 10, 85))
    }, 150)

    try {
      await onUpload(pendingFile)
      setProgress(100)
      setPreview(null)
      setPendingFile(null)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Upload failed. Please try again.')
    } finally {
      clearInterval(progressInterval)
      setUploading(false)
    }
  }, [pendingFile, onUpload])

  const handleCancel = useCallback(() => {
    if (preview) URL.revokeObjectURL(preview)
    setPreview(null)
    setPendingFile(null)
    setError(null)
  }, [preview])

  const displayImage = preview ?? currentImageUrl

  return (
    <div className={clsx('flex flex-col gap-3', className)}>
      {/* Drop zone / preview */}
      <div
        className={clsx(
          'relative rounded-xl border-2 border-dashed overflow-hidden',
          'transition-colors duration-200 aspect-[2/1]',
          dragOver
            ? 'border-brand-400 bg-brand-50'
            : displayImage
              ? 'border-gray-200'
              : 'border-gray-300 hover:border-brand-400 hover:bg-gray-50',
        )}
        onDragOver={(e) => {
          e.preventDefault()
          setDragOver(true)
        }}
        onDragLeave={() => setDragOver(false)}
        onDrop={handleDrop}
      >
        {displayImage ? (
          <>
            <img
              src={displayImage}
              alt="Panorama preview"
              className="w-full h-full object-cover"
            />
            {/* Overlay with change button */}
            <div className="absolute inset-0 bg-black/0 hover:bg-black/30 transition-colors flex items-center justify-center opacity-0 hover:opacity-100">
              <button
                onClick={() => inputRef.current?.click()}
                className="px-3 py-1.5 bg-white rounded-lg text-sm font-medium text-gray-900 shadow"
              >
                Change image
              </button>
            </div>
          </>
        ) : (
          <button
            type="button"
            onClick={() => inputRef.current?.click()}
            className="w-full h-full flex flex-col items-center justify-center gap-2 text-gray-400 hover:text-brand-600"
          >
            <Upload className="w-8 h-8" />
            <div className="text-center">
              <p className="text-sm font-medium">Drop panorama here or click to browse</p>
              <p className="text-xs mt-0.5">JPEG or WebP · min 2048px wide · 2:1 ratio</p>
            </div>
          </button>
        )}
      </div>

      {/* Error message */}
      {error && (
        <div className="flex items-start gap-2 text-sm text-red-600 bg-red-50 rounded-lg px-3 py-2">
          <AlertCircle className="w-4 h-4 flex-shrink-0 mt-0.5" />
          {error}
        </div>
      )}

      {/* Upload progress */}
      {uploading && (
        <div className="space-y-1">
          <div className="flex justify-between text-xs text-gray-500">
            <span>Uploading…</span>
            <span>{progress}%</span>
          </div>
          <div className="h-1.5 bg-gray-200 rounded-full overflow-hidden">
            <div
              className="h-full bg-brand-600 rounded-full transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      )}

      {/* Pending file actions */}
      {pendingFile && !uploading && (
        <div className="flex items-center gap-2">
          <div className="flex items-center gap-2 flex-1 min-w-0 text-sm text-gray-700">
            <Image className="w-4 h-4 flex-shrink-0 text-gray-400" />
            <span className="truncate">{pendingFile.name}</span>
            <span className="text-gray-400 text-xs flex-shrink-0">
              {(pendingFile.size / (1024 * 1024)).toFixed(1)} MB
            </span>
          </div>
          <Button variant="ghost" size="sm" onClick={handleCancel}>
            <X className="w-4 h-4" />
          </Button>
          <Button size="sm" onClick={handleSave}>
            Save panorama
          </Button>
        </div>
      )}

      {/* Hidden file input */}
      <input
        ref={inputRef}
        type="file"
        accept="image/jpeg,image/webp,image/png"
        className="sr-only"
        onChange={handleInputChange}
        aria-label="Select panorama image"
      />
    </div>
  )
}

export default PanoramaUpload
