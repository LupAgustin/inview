import { Suspense, useRef, useState, useCallback, useEffect } from 'react'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import type { OrbitControls as OrbitControlsType } from 'three-stdlib'
import * as THREE from 'three'
import { Crosshair, RotateCcw, Smartphone } from 'lucide-react'
import { clsx } from 'clsx'
import { PanoramaContent } from './PanoramaContent'
import LoadingSpinner from '../ui/LoadingSpinner'
import type { Hotspot, Room } from '@inview/shared'

// ─── Types ─────────────────────────────────────────────────────────────────────

interface PanoramaViewerProps {
  /** URL of the equirectangular panorama image */
  imageUrl: string
  /** Hotspots visible in this room */
  hotspots?: Hotspot[]
  /** All rooms in the property (for hotspot labels) */
  rooms?: Room[]
  /** Called when the user clicks a hotspot (navigates to another room) */
  onHotspotClick?: (hotspot: Hotspot) => void
  /** If true, clicking on the panorama places a new hotspot pin */
  editMode?: boolean
  /** Called in editMode when the user clicks to place a hotspot */
  onPlaceHotspot?: (pitch: number, yaw: number) => void
  /** Extra class names for the outer container */
  className?: string
  /** Loading state — shows skeleton/spinner */
  loading?: boolean
}

// ─── Gyroscope permission (iOS 13+) ───────────────────────────────────────────

async function requestGyroscopePermission(): Promise<boolean> {
  if (
    typeof DeviceOrientationEvent !== 'undefined' &&
    typeof (DeviceOrientationEvent as { requestPermission?: () => Promise<string> })
      .requestPermission === 'function'
  ) {
    const permission = await (
      DeviceOrientationEvent as { requestPermission: () => Promise<string> }
    ).requestPermission()
    return permission === 'granted'
  }
  return true // Android + desktop — no permission needed
}

function isMobileDevice(): boolean {
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent)
}

// ─── PanoramaViewer ────────────────────────────────────────────────────────────

export function PanoramaViewer({
  imageUrl,
  hotspots = [],
  rooms = [],
  onHotspotClick,
  editMode = false,
  onPlaceHotspot,
  className,
  loading = false,
}: PanoramaViewerProps) {
  const controlsRef = useRef<OrbitControlsType>(null)
  const [gyroEnabled, setGyroEnabled] = useState(false)
  const [gyroAvailable] = useState(() => isMobileDevice())
  const deviceOrientRef = useRef<{ alpha: number; beta: number; gamma: number } | null>(null)

  // ── Gyroscope handler ────────────────────────────────────────────────────────
  useEffect(() => {
    if (!gyroEnabled) return

    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (e.alpha === null || e.beta === null || e.gamma === null) return
      deviceOrientRef.current = { alpha: e.alpha, beta: e.beta, gamma: e.gamma }
    }

    window.addEventListener('deviceorientation', handleOrientation)
    return () => window.removeEventListener('deviceorientation', handleOrientation)
  }, [gyroEnabled])

  const handleEnableGyro = useCallback(async () => {
    const granted = await requestGyroscopePermission()
    if (granted) setGyroEnabled(true)
  }, [])

  const handleResetView = useCallback(() => {
    if (!controlsRef.current) return
    controlsRef.current.reset()
  }, [])

  if (loading) {
    return (
      <div className={clsx('flex items-center justify-center bg-gray-900 rounded-xl', className)}>
        <LoadingSpinner size="lg" className="text-white" />
      </div>
    )
  }

  return (
    <div
      className={clsx(
        'relative bg-gray-900 rounded-xl overflow-hidden panorama-container',
        editMode && 'cursor-crosshair',
        className,
      )}
    >
      {/* WebGL Canvas */}
      <Canvas
        camera={{ fov: 75, near: 0.1, far: 1000, position: [0, 0, 0.1] }}
        gl={{ antialias: true, alpha: false }}
        dpr={[1, 2]}
      >
        <Suspense fallback={null}>
          <PanoramaContent
            imageUrl={imageUrl}
            hotspots={hotspots}
            rooms={rooms}
            onHotspotClick={onHotspotClick ?? (() => {})}
            editMode={editMode}
            onPlaceHotspot={onPlaceHotspot}
          />
        </Suspense>

        <OrbitControls
          ref={controlsRef}
          enableZoom={false}
          enablePan={false}
          rotateSpeed={-0.4}
          autoRotate={false}
          minPolarAngle={Math.PI * 0.1}
          maxPolarAngle={Math.PI * 0.9}
          makeDefault
        />
      </Canvas>

      {/* Edit mode banner */}
      {editMode && (
        <div className="absolute top-3 left-1/2 -translate-x-1/2 flex items-center gap-2 bg-black/70 backdrop-blur-sm text-white text-xs px-3 py-1.5 rounded-full pointer-events-none">
          <Crosshair className="w-3.5 h-3.5" />
          Click anywhere to place a hotspot
        </div>
      )}

      {/* Controls overlay */}
      <div className="absolute bottom-3 right-3 flex gap-2">
        {gyroAvailable && !gyroEnabled && (
          <button
            onClick={handleEnableGyro}
            className="
              flex items-center gap-1.5 px-3 py-1.5 rounded-lg
              bg-black/60 backdrop-blur-sm text-white text-xs font-medium
              hover:bg-black/80 transition-colors
            "
            title="Enable gyroscope"
          >
            <Smartphone className="w-3.5 h-3.5" />
            Gyroscope
          </button>
        )}
        <button
          onClick={handleResetView}
          className="
            w-8 h-8 rounded-lg flex items-center justify-center
            bg-black/60 backdrop-blur-sm text-white
            hover:bg-black/80 transition-colors
          "
          title="Reset view"
          aria-label="Reset camera view"
        >
          <RotateCcw className="w-4 h-4" />
        </button>
      </div>
    </div>
  )
}

export default PanoramaViewer
