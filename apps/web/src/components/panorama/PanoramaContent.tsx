import { Suspense, useEffect, useMemo, useRef } from 'react'
import { useLoader, useFrame, useThree } from '@react-three/fiber'
import { Html } from '@react-three/drei'
import * as THREE from 'three'
import type { Hotspot, Room } from '@inview/shared'

// ─── Coordinate helpers ────────────────────────────────────────────────────────

/**
 * Convert Pannellum-style pitch/yaw to a 3D world-space position on the sphere.
 *
 * Convention (camera looks toward -Z initially):
 *   pitch  ∈ [-90°, 90°]  — 0 = horizon, 90 = zenith
 *   yaw    ∈ [0°, 360°)   — 0 = forward, 90 = right, 180 = back, 270 = left
 */
export function pitchYawToPosition(
  pitch: number,
  yaw: number,
  radius = 490,
): [number, number, number] {
  const pitchRad = THREE.MathUtils.degToRad(pitch)
  const yawRad = THREE.MathUtils.degToRad(yaw)
  return [
    radius * Math.sin(yawRad) * Math.cos(pitchRad),
    radius * Math.sin(pitchRad),
    -radius * Math.cos(yawRad) * Math.cos(pitchRad),
  ]
}

/**
 * Convert a 3D intersection point on the sphere back to pitch/yaw angles.
 * Used in the hotspot editor when the user clicks to place a hotspot.
 */
export function positionToPitchYaw(point: THREE.Vector3): { pitch: number; yaw: number } {
  const r = point.length()
  const pitch = THREE.MathUtils.radToDeg(Math.asin(point.y / r))
  const yawRaw = THREE.MathUtils.radToDeg(Math.atan2(point.x, -point.z))
  const yaw = ((yawRaw % 360) + 360) % 360
  return { pitch, yaw }
}

// ─── PanoramaSphere ─────────────────────────────────────────────────────────────

interface PanoramaSphereProps {
  imageUrl: string
  opacity?: number
}

function PanoramaSphere({ imageUrl, opacity = 1 }: PanoramaSphereProps) {
  const texture = useLoader(THREE.TextureLoader, imageUrl)

  useEffect(() => {
    texture.colorSpace = THREE.SRGBColorSpace
    texture.minFilter = THREE.LinearFilter
    texture.magFilter = THREE.LinearFilter
    texture.generateMipmaps = false
  }, [texture])

  return (
    // rotation aligns panorama center (u=0.5) with camera's initial look direction (-Z)
    <mesh rotation={[0, Math.PI / 2, 0]}>
      <sphereGeometry args={[500, 64, 32]} />
      <meshBasicMaterial
        map={texture}
        side={THREE.BackSide}
        transparent={opacity < 1}
        opacity={opacity}
      />
    </mesh>
  )
}

// ─── HotspotMarker ──────────────────────────────────────────────────────────────

interface HotspotMarkerProps {
  hotspot: Hotspot
  targetRoom: Room | undefined
  onClick: () => void
}

export function HotspotMarker({ hotspot, targetRoom, onClick }: HotspotMarkerProps) {
  const position = pitchYawToPosition(hotspot.pitch, hotspot.yaw)
  const divRef = useRef<HTMLDivElement>(null)

  // Hide hotspots that are behind the camera to avoid HTML mirroring artefacts
  useFrame(({ camera }) => {
    if (!divRef.current) return
    const hotspotDir = new THREE.Vector3(...position).normalize()
    const cameraDir = camera.getWorldDirection(new THREE.Vector3())
    const dot = hotspotDir.dot(cameraDir)
    const opacity = dot > 0 ? '1' : '0'
    const pointer = dot > 0 ? 'auto' : 'none'
    divRef.current.style.opacity = opacity
    divRef.current.style.pointerEvents = pointer
  })

  return (
    <Html position={position} center occlude={false} zIndexRange={[10, 0]}>
      <div
        ref={divRef}
        className="transition-opacity duration-200"
        style={{ opacity: 1 }}
      >
        <button
          onClick={onClick}
          className="
            group flex flex-col items-center gap-1.5 cursor-pointer
            focus:outline-none focus-visible:ring-2 focus-visible:ring-white
          "
          aria-label={`Navigate to ${targetRoom?.name ?? 'next room'}`}
        >
          {/* Arrow circle */}
          <div
            className="
              w-12 h-12 rounded-full border-2 border-white bg-white/20
              flex items-center justify-center backdrop-blur-sm
              group-hover:bg-white/40 group-hover:scale-110
              transition-all duration-200 shadow-lg
            "
          >
            <svg
              className="w-6 h-6 text-white"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
              aria-hidden="true"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M5 15l7-7 7 7"
              />
            </svg>
          </div>
          {/* Label */}
          <span
            className="
              px-2 py-0.5 rounded-full text-xs font-medium text-white
              bg-black/50 backdrop-blur-sm whitespace-nowrap
            "
          >
            {hotspot.label ?? targetRoom?.name ?? 'Go'}
          </span>
        </button>
      </div>
    </Html>
  )
}

// ─── EditClickOverlay ───────────────────────────────────────────────────────────

/**
 * Invisible mesh that captures click events in edit mode.
 * Converts the 3D click position back to pitch/yaw and calls onPlace.
 */
interface EditClickOverlayProps {
  onPlace: (pitch: number, yaw: number) => void
}

export function EditClickOverlay({ onPlace }: EditClickOverlayProps) {
  const sphereRef = useRef<THREE.Mesh>(null)

  const handleClick = (event: THREE.Event) => {
    // ThreeEvent from @react-three/fiber
    const e = event as unknown as { point: THREE.Vector3; stopPropagation: () => void }
    e.stopPropagation()
    const { pitch, yaw } = positionToPitchYaw(e.point)
    onPlace(pitch, yaw)
  }

  return (
    <mesh ref={sphereRef} onClick={handleClick}>
      <sphereGeometry args={[495, 32, 16]} />
      {/* Invisible material — only used for raycasting */}
      <meshBasicMaterial transparent opacity={0} side={THREE.BackSide} />
    </mesh>
  )
}

// ─── PanoramaContent ────────────────────────────────────────────────────────────

interface PanoramaContentProps {
  imageUrl: string
  hotspots: Hotspot[]
  rooms: Room[]
  onHotspotClick: (hotspot: Hotspot) => void
  editMode: boolean
  onPlaceHotspot?: (pitch: number, yaw: number) => void
}

export function PanoramaContent({
  imageUrl,
  hotspots,
  rooms,
  onHotspotClick,
  editMode,
  onPlaceHotspot,
}: PanoramaContentProps) {
  const roomMap = useMemo(
    () => new Map(rooms.map((r) => [r.id, r])),
    [rooms],
  )

  return (
    <>
      <Suspense fallback={null}>
        <PanoramaSphere imageUrl={imageUrl} />
      </Suspense>

      {hotspots.map((hotspot) => (
        <HotspotMarker
          key={hotspot.id}
          hotspot={hotspot}
          targetRoom={roomMap.get(hotspot.to_room_id)}
          onClick={() => onHotspotClick(hotspot)}
        />
      ))}

      {editMode && onPlaceHotspot && (
        <EditClickOverlay onPlace={onPlaceHotspot} />
      )}
    </>
  )
}
