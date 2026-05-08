import { useState, useCallback, useEffect } from 'react'
import { useParams } from 'react-router-dom'
import {
  ChevronLeft,
  ChevronRight,
  MapPin,
  Layers,
  X,
  AlertTriangle,
  Loader2,
} from 'lucide-react'
import { useTourBySlug } from '../../hooks/useTour'
import PanoramaViewer from '../../components/panorama/PanoramaViewer'
import type { Hotspot, Room } from '@inview/shared'
import { clsx } from 'clsx'

// ─── Room thumbnail strip ──────────────────────────────────────────────────────

function RoomStrip({
  rooms,
  currentRoomId,
  onSelect,
}: {
  rooms: Room[]
  currentRoomId: string
  onSelect: (room: Room) => void
}) {
  return (
    <div className="flex gap-2 overflow-x-auto scrollbar-thin py-1 px-1">
      {rooms.map((room, index) => (
        <button
          key={room.id}
          onClick={() => onSelect(room)}
          className={clsx(
            'flex-shrink-0 flex flex-col items-center gap-1 group',
            'focus:outline-none focus-visible:ring-2 focus-visible:ring-white rounded-lg',
          )}
          aria-label={`Go to ${room.name}`}
          aria-current={room.id === currentRoomId ? 'true' : undefined}
        >
          <div
            className={clsx(
              'w-16 h-10 rounded-lg overflow-hidden border-2 transition-all duration-200',
              room.id === currentRoomId
                ? 'border-white scale-105 shadow-lg'
                : 'border-transparent opacity-60 group-hover:opacity-100 group-hover:border-white/50',
            )}
          >
            {room.panorama_url ? (
              <img
                src={room.panorama_url}
                alt=""
                className="w-full h-full object-cover"
                loading="lazy"
              />
            ) : (
              <div className="w-full h-full bg-gray-700" />
            )}
          </div>
          <span className="text-white/80 text-xs font-medium">
            {index + 1}. {room.name.length > 10 ? room.name.slice(0, 9) + '…' : room.name}
          </span>
        </button>
      ))}
    </div>
  )
}

// ─── TourViewerPage ────────────────────────────────────────────────────────────

export default function TourViewerPage() {
  const { slug } = useParams<{ slug: string }>()
  const { data: tour, isLoading, error } = useTourBySlug(slug ?? '')

  const [currentRoomId, setCurrentRoomId] = useState<string | null>(null)
  const [showRoomStrip, setShowRoomStrip] = useState(false)

  const rooms = tour?.property?.rooms ?? []

  // Set initial room on load
  useEffect(() => {
    if (rooms.length > 0 && !currentRoomId) {
      setCurrentRoomId(rooms[0].id)
    }
  }, [rooms, currentRoomId])

  const currentRoom = rooms.find((r) => r.id === currentRoomId)
  const currentIndex = rooms.findIndex((r) => r.id === currentRoomId)
  const hotspots = currentRoom?.hotspots ?? []

  const navigateToRoom = useCallback(
    (room: Room) => {
      if (room.panorama_url) {
        setCurrentRoomId(room.id)
      }
    },
    [],
  )

  const handleHotspotClick = useCallback(
    (hotspot: Hotspot) => {
      const target = rooms.find((r) => r.id === hotspot.to_room_id)
      if (target) navigateToRoom(target)
    },
    [rooms, navigateToRoom],
  )

  const handlePrev = () => {
    if (currentIndex > 0) navigateToRoom(rooms[currentIndex - 1])
  }

  const handleNext = () => {
    if (currentIndex < rooms.length - 1) navigateToRoom(rooms[currentIndex + 1])
  }

  // ── Keyboard navigation ────────────────────────────────────────────────────

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'ArrowLeft') handlePrev()
      if (e.key === 'ArrowRight') handleNext()
    }
    window.addEventListener('keydown', handleKey)
    return () => window.removeEventListener('keydown', handleKey)
  })

  // ── Loading ────────────────────────────────────────────────────────────────

  if (isLoading) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-4">
        <Loader2 className="w-10 h-10 animate-spin text-brand-400" />
        <p className="text-gray-400 text-sm">Loading tour…</p>
      </div>
    )
  }

  // ── Error / not found ──────────────────────────────────────────────────────

  if (error || !tour) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-4 px-4 text-center">
        <AlertTriangle className="w-12 h-12 text-gray-500" />
        <h1 className="text-xl font-semibold text-white">Tour not found</h1>
        <p className="text-gray-400 text-sm max-w-xs">
          This tour may have been unpublished or the link may be incorrect.
        </p>
      </div>
    )
  }

  // ── No panorama ────────────────────────────────────────────────────────────

  if (!currentRoom?.panorama_url) {
    return (
      <div className="min-h-screen bg-gray-950 flex flex-col items-center justify-center gap-4">
        <p className="text-gray-400 text-sm">No panorama available for this room.</p>
      </div>
    )
  }

  return (
    <div className="h-screen w-screen bg-gray-950 flex flex-col overflow-hidden">
      {/* Panorama — fills available space */}
      <div className="relative flex-1 min-h-0">
        <PanoramaViewer
          imageUrl={currentRoom.panorama_url}
          hotspots={hotspots}
          rooms={rooms}
          onHotspotClick={handleHotspotClick}
          className="h-full w-full rounded-none"
        />

        {/* Top bar */}
        <div className="absolute top-0 inset-x-0 bg-gradient-to-b from-black/60 to-transparent pointer-events-none">
          <div className="flex items-start justify-between px-4 pt-4 pb-8">
            <div>
              <h1 className="text-white font-semibold text-lg leading-tight">
                {tour.property.name}
              </h1>
              {tour.property.address && (
                <p className="text-white/60 text-xs flex items-center gap-1 mt-0.5">
                  <MapPin className="w-3 h-3" />
                  {tour.property.address}
                </p>
              )}
            </div>
            {/* Powered by badge */}
            <span className="text-white/30 text-xs">Powered by InView</span>
          </div>
        </div>

        {/* Room name overlay */}
        <div className="absolute bottom-20 left-1/2 -translate-x-1/2 pointer-events-none">
          <div className="bg-black/50 backdrop-blur-sm text-white text-sm font-medium px-4 py-1.5 rounded-full">
            {currentIndex + 1}/{rooms.length} — {currentRoom.name}
          </div>
        </div>

        {/* Prev / Next arrows */}
        {rooms.length > 1 && (
          <>
            <button
              onClick={handlePrev}
              disabled={currentIndex === 0}
              className="
                absolute left-3 top-1/2 -translate-y-1/2
                w-10 h-10 rounded-full bg-black/50 backdrop-blur-sm
                flex items-center justify-center text-white
                disabled:opacity-30 hover:bg-black/70 transition-colors
              "
              aria-label="Previous room"
            >
              <ChevronLeft className="w-5 h-5" />
            </button>
            <button
              onClick={handleNext}
              disabled={currentIndex === rooms.length - 1}
              className="
                absolute right-3 top-1/2 -translate-y-1/2
                w-10 h-10 rounded-full bg-black/50 backdrop-blur-sm
                flex items-center justify-center text-white
                disabled:opacity-30 hover:bg-black/70 transition-colors
              "
              aria-label="Next room"
            >
              <ChevronRight className="w-5 h-5" />
            </button>
          </>
        )}

        {/* Room strip toggle */}
        <button
          onClick={() => setShowRoomStrip((v) => !v)}
          className="
            absolute bottom-4 right-4
            flex items-center gap-1.5 px-3 py-1.5 rounded-lg
            bg-black/60 backdrop-blur-sm text-white text-xs font-medium
            hover:bg-black/80 transition-colors
          "
          aria-label={showRoomStrip ? 'Hide room list' : 'Show all rooms'}
        >
          {showRoomStrip ? <X className="w-3.5 h-3.5" /> : <Layers className="w-3.5 h-3.5" />}
          {showRoomStrip ? 'Close' : 'All rooms'}
        </button>
      </div>

      {/* Room strip panel */}
      <div
        className={clsx(
          'bg-gray-900/95 backdrop-blur-sm border-t border-white/10',
          'transition-all duration-300 overflow-hidden',
          showRoomStrip ? 'max-h-32 py-3 px-4' : 'max-h-0',
        )}
      >
        <RoomStrip
          rooms={rooms}
          currentRoomId={currentRoomId ?? ''}
          onSelect={navigateToRoom}
        />
      </div>
    </div>
  )
}
