import { useState, useCallback } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { ArrowLeft, Crosshair, Loader2, Trash2, Plus } from 'lucide-react'
import DashboardLayout from '../../components/layout/DashboardLayout'
import PanoramaViewer from '../../components/panorama/PanoramaViewer'
import PanoramaUpload from '../../components/upload/PanoramaUpload'
import Button from '../../components/ui/Button'
import Modal from '../../components/ui/Modal'
import { Card, CardHeader, CardTitle } from '../../components/ui/Card'
import { useRoom, useUpdateRoom, useUploadPanorama } from '../../hooks/useRooms'
import { useRooms } from '../../hooks/useRooms'
import { useHotspots, useCreateHotspot, useDeleteHotspot } from '../../hooks/useHotspots'
import type { Room } from '@inview/shared'
import toast from 'react-hot-toast'
import { clsx } from 'clsx'

// ─── Room selector for hotspot target ─────────────────────────────────────────

function RoomSelector({
  rooms,
  excludeRoomId,
  value,
  onChange,
}: {
  rooms: Room[]
  excludeRoomId: string
  value: string
  onChange: (id: string) => void
}) {
  const available = rooms.filter((r) => r.id !== excludeRoomId)

  if (available.length === 0) {
    return (
      <p className="text-sm text-gray-500 bg-amber-50 rounded-lg p-3">
        You need at least one other room to link to. Add more rooms to the property first.
      </p>
    )
  }

  return (
    <div className="flex flex-col gap-2">
      {available.map((room) => (
        <label
          key={room.id}
          className={clsx(
            'flex items-center gap-3 p-3 rounded-lg border cursor-pointer transition-colors',
            value === room.id
              ? 'border-brand-500 bg-brand-50'
              : 'border-gray-200 hover:border-brand-300',
          )}
        >
          <input
            type="radio"
            name="target-room"
            value={room.id}
            checked={value === room.id}
            onChange={() => onChange(room.id)}
            className="accent-brand-600"
          />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-medium text-gray-900">{room.name}</p>
            {!room.panorama_url && (
              <p className="text-xs text-amber-600">No panorama yet</p>
            )}
          </div>
          {room.panorama_url && (
            <img
              src={room.panorama_url}
              alt=""
              className="w-14 h-8 object-cover rounded"
            />
          )}
        </label>
      ))}
    </div>
  )
}

// ─── RoomEditorPage ────────────────────────────────────────────────────────────

export default function RoomEditorPage() {
  const { propertyId, roomId } = useParams<{ propertyId: string; roomId: string }>()
  const navigate = useNavigate()

  const { data: room, isLoading: roomLoading } = useRoom(roomId!)
  const { data: allRooms = [] } = useRooms(propertyId!)
  const { data: hotspots = [], isLoading: hotspotsLoading } = useHotspots(roomId!)

  const updateRoom = useUpdateRoom(roomId!)
  const uploadPanorama = useUploadPanorama()
  const createHotspot = useCreateHotspot()
  const deleteHotspot = useDeleteHotspot(roomId!)

  // Edit-mode state
  const [editModeActive, setEditModeActive] = useState(false)
  const [pendingPosition, setPendingPosition] = useState<{ pitch: number; yaw: number } | null>(null)
  const [targetRoomId, setTargetRoomId] = useState('')
  const [hotspotLabel, setHotspotLabel] = useState('')
  const [addHotspotModalOpen, setAddHotspotModalOpen] = useState(false)

  // ── Panorama upload ────────────────────────────────────────────────────────

  const handleUpload = useCallback(
    async (file: File) => {
      if (!roomId) return
      const url = await uploadPanorama.mutateAsync({ roomId, file })
      await updateRoom.mutateAsync({ panorama_url: url })
      toast.success('Panorama saved!')
    },
    [roomId, uploadPanorama, updateRoom],
  )

  // ── Hotspot placement ──────────────────────────────────────────────────────

  const handlePlaceHotspot = useCallback((pitch: number, yaw: number) => {
    if (!editModeActive) return
    setPendingPosition({ pitch, yaw })
    setTargetRoomId('')
    setHotspotLabel('')
    setAddHotspotModalOpen(true)
    setEditModeActive(false)
  }, [editModeActive])

  const handleSaveHotspot = async () => {
    if (!pendingPosition || !targetRoomId || !roomId) return

    try {
      await createHotspot.mutateAsync({
        from_room_id: roomId,
        to_room_id: targetRoomId,
        pitch: pendingPosition.pitch,
        yaw: pendingPosition.yaw,
        label: hotspotLabel.trim() || null,
      })
      toast.success('Hotspot added')
      setAddHotspotModalOpen(false)
      setPendingPosition(null)
    } catch {
      toast.error('Failed to save hotspot')
    }
  }

  const handleDeleteHotspot = async (hotspotId: string) => {
    if (!confirm('Delete this hotspot?')) return
    try {
      await deleteHotspot.mutateAsync(hotspotId)
      toast.success('Hotspot deleted')
    } catch {
      toast.error('Failed to delete hotspot')
    }
  }

  // ── Loading / not found ────────────────────────────────────────────────────

  if (roomLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
        </div>
      </DashboardLayout>
    )
  }

  if (!room) {
    return (
      <DashboardLayout>
        <div className="text-center py-24">
          <p className="text-gray-500">Room not found.</p>
        </div>
      </DashboardLayout>
    )
  }

  const targetRoom = allRooms.find((r) => r.id === targetRoomId)

  return (
    <DashboardLayout
      breadcrumbs={[
        { label: 'Properties', href: '/dashboard' },
        { label: 'Property', href: `/dashboard/properties/${propertyId}` },
        { label: room.name },
      ]}
    >
      <div className="max-w-5xl mx-auto space-y-5">
        {/* Header */}
        <div className="flex items-center gap-3">
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate(`/dashboard/properties/${propertyId}`)}
          >
            Back
          </Button>
          <h1 className="text-xl font-bold text-gray-900">{room.name}</h1>
        </div>

        {/* Panorama viewer */}
        <Card padding="none" className="overflow-hidden">
          {room.panorama_url ? (
            <>
              {/* Viewer toolbar */}
              <div className="flex items-center justify-between px-4 py-3 border-b border-gray-100">
                <p className="text-sm font-medium text-gray-700">360° Preview</p>
                <Button
                  size="sm"
                  variant={editModeActive ? 'primary' : 'secondary'}
                  icon={<Crosshair className="w-4 h-4" />}
                  onClick={() => setEditModeActive((v) => !v)}
                >
                  {editModeActive ? 'Cancel placement' : 'Add hotspot'}
                </Button>
              </div>

              <PanoramaViewer
                imageUrl={room.panorama_url}
                hotspots={hotspots}
                rooms={allRooms}
                onHotspotClick={() => {}} // no navigation in editor
                editMode={editModeActive}
                onPlaceHotspot={handlePlaceHotspot}
                className="h-[480px]"
              />
            </>
          ) : (
            <div className="p-6">
              <h3 className="text-sm font-semibold text-gray-900 mb-3">Upload panorama</h3>
              <PanoramaUpload onUpload={handleUpload} />
            </div>
          )}
        </Card>

        {/* Panorama replacement */}
        {room.panorama_url && (
          <Card>
            <CardHeader>
              <CardTitle>Replace panorama</CardTitle>
            </CardHeader>
            <PanoramaUpload
              onUpload={handleUpload}
              currentImageUrl={room.panorama_url}
            />
          </Card>
        )}

        {/* Hotspots list */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Hotspots</CardTitle>
              <p className="text-xs text-gray-500 mt-0.5">
                {hotspots.length} connection{hotspots.length !== 1 ? 's' : ''}
              </p>
            </div>
            {room.panorama_url && (
              <Button
                size="sm"
                variant="secondary"
                icon={<Plus className="w-4 h-4" />}
                onClick={() => setEditModeActive(true)}
              >
                Add hotspot
              </Button>
            )}
          </CardHeader>

          {hotspotsLoading ? (
            <div className="flex justify-center py-6">
              <Loader2 className="w-5 h-5 animate-spin text-brand-600" />
            </div>
          ) : hotspots.length > 0 ? (
            <div className="space-y-2">
              {hotspots.map((hotspot) => {
                const target = allRooms.find((r) => r.id === hotspot.to_room_id)
                return (
                  <div
                    key={hotspot.id}
                    className="flex items-center gap-3 p-3 bg-gray-50 rounded-lg"
                  >
                    <div className="flex-1 text-sm">
                      <p className="font-medium text-gray-900">
                        → {hotspot.label ?? target?.name ?? 'Unknown room'}
                      </p>
                      <p className="text-xs text-gray-400 font-mono mt-0.5">
                        pitch: {hotspot.pitch.toFixed(1)}° yaw: {hotspot.yaw.toFixed(1)}°
                      </p>
                    </div>
                    <Button
                      variant="ghost"
                      size="sm"
                      className="text-red-400 hover:bg-red-50"
                      onClick={() => handleDeleteHotspot(hotspot.id)}
                      aria-label="Delete hotspot"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </Button>
                  </div>
                )
              })}
            </div>
          ) : (
            <p className="text-sm text-gray-500 text-center py-6">
              No hotspots yet.{' '}
              {room.panorama_url
                ? 'Click "Add hotspot", then click on the panorama to place one.'
                : 'Upload a panorama first, then add hotspots.'}
            </p>
          )}
        </Card>
      </div>

      {/* Add hotspot modal */}
      <Modal
        isOpen={addHotspotModalOpen}
        onClose={() => { setAddHotspotModalOpen(false); setPendingPosition(null) }}
        title="Link to another room"
        footer={
          <>
            <Button
              variant="secondary"
              onClick={() => { setAddHotspotModalOpen(false); setPendingPosition(null) }}
            >
              Cancel
            </Button>
            <Button
              onClick={handleSaveHotspot}
              disabled={!targetRoomId}
              loading={createHotspot.isPending}
            >
              Add hotspot
            </Button>
          </>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Choose which room this hotspot leads to, and optionally add a label.
          </p>
          <RoomSelector
            rooms={allRooms}
            excludeRoomId={roomId!}
            value={targetRoomId}
            onChange={setTargetRoomId}
          />
          {targetRoomId && (
            <div>
              <label className="text-sm font-medium text-gray-700">
                Label <span className="text-gray-400 font-normal">(optional)</span>
              </label>
              <input
                type="text"
                className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-brand-500"
                placeholder={targetRoom?.name ?? 'e.g. Go to kitchen'}
                value={hotspotLabel}
                onChange={(e) => setHotspotLabel(e.target.value)}
              />
            </div>
          )}
          {pendingPosition && (
            <p className="text-xs text-gray-400 font-mono">
              Position: pitch {pendingPosition.pitch.toFixed(1)}°, yaw {pendingPosition.yaw.toFixed(1)}°
            </p>
          )}
        </div>
      </Modal>
    </DashboardLayout>
  )
}
