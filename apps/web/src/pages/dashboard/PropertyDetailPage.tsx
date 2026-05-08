import { useState } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import {
  Plus,
  Layers,
  Eye,
  Share2,
  Pencil,
  Trash2,
  Loader2,
  ArrowLeft,
  CheckCircle2,
  Copy,
  Globe,
  Camera,
} from 'lucide-react'
import DashboardLayout from '../../components/layout/DashboardLayout'
import { Card, CardHeader, CardTitle } from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Badge from '../../components/ui/Badge'
import { useProperty, useUpdateProperty, useDeleteProperty } from '../../hooks/useProperties'
import { useRooms, useCreateRoom, useDeleteRoom } from '../../hooks/useRooms'
import { supabase } from '../../lib/supabase'
import type { Room } from '@inview/shared'
import toast from 'react-hot-toast'
import { clsx } from 'clsx'

// ─── Room card ─────────────────────────────────────────────────────────────────

function RoomCard({
  room,
  index,
  propertyId,
  onDelete,
}: {
  room: Room
  index: number
  propertyId: string
  onDelete: () => void
}) {
  const navigate = useNavigate()

  return (
    <div className="flex items-center gap-4 p-4 bg-white rounded-xl border border-gray-200 hover:border-brand-200 hover:shadow-sm transition-all">
      {/* Number badge */}
      <div className="w-8 h-8 rounded-full bg-brand-50 text-brand-700 text-sm font-semibold flex items-center justify-center flex-shrink-0">
        {index + 1}
      </div>

      {/* Thumbnail */}
      <div className="w-16 h-10 rounded-lg overflow-hidden bg-gray-100 flex-shrink-0">
        {room.panorama_url ? (
          <img src={room.panorama_url} alt="" className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full flex items-center justify-center">
            <Camera className="w-4 h-4 text-gray-300" />
          </div>
        )}
      </div>

      {/* Name */}
      <div className="flex-1 min-w-0">
        <p className="text-sm font-medium text-gray-900 truncate">{room.name}</p>
        {!room.panorama_url && (
          <p className="text-xs text-amber-600 mt-0.5">No panorama uploaded</p>
        )}
      </div>

      {/* Actions */}
      <div className="flex items-center gap-2 flex-shrink-0">
        <Button
          variant="secondary"
          size="sm"
          icon={<Pencil className="w-3.5 h-3.5" />}
          onClick={() => navigate(`/dashboard/properties/${propertyId}/rooms/${room.id}`)}
        >
          Edit
        </Button>
        <Button
          variant="ghost"
          size="sm"
          onClick={onDelete}
          className="text-red-500 hover:bg-red-50"
          aria-label="Delete room"
        >
          <Trash2 className="w-3.5 h-3.5" />
        </Button>
      </div>
    </div>
  )
}

// ─── PropertyDetailPage ────────────────────────────────────────────────────────

export default function PropertyDetailPage() {
  const { propertyId } = useParams<{ propertyId: string }>()
  const navigate = useNavigate()

  const { data: property, isLoading: propLoading } = useProperty(propertyId!)
  const { data: rooms = [], isLoading: roomsLoading } = useRooms(propertyId!)
  const createRoom = useCreateRoom()
  const deleteRoom = useDeleteRoom(propertyId!)
  const deleteProperty = useDeleteProperty()
  const updateProperty = useUpdateProperty(propertyId!)

  const [addRoomOpen, setAddRoomOpen] = useState(false)
  const [newRoomName, setNewRoomName] = useState('')
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false)
  const [publishLoading, setPublishLoading] = useState(false)
  const [tourSlug, setTourSlug] = useState<string | null>(null)
  const [showShareModal, setShowShareModal] = useState(false)

  const tourUrl = tourSlug ? `${window.location.origin}/tour/${tourSlug}` : null

  // ── Create room ────────────────────────────────────────────────────────────

  const handleCreateRoom = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!newRoomName.trim() || !propertyId) return
    try {
      await createRoom.mutateAsync({
        property_id: propertyId,
        name: newRoomName.trim(),
        order_index: rooms.length,
      })
      setNewRoomName('')
      setAddRoomOpen(false)
      toast.success('Room added')
    } catch {
      toast.error('Failed to add room')
    }
  }

  // ── Delete room ────────────────────────────────────────────────────────────

  const handleDeleteRoom = async (roomId: string) => {
    if (!confirm('Delete this room? All its hotspots will also be removed.')) return
    try {
      await deleteRoom.mutateAsync(roomId)
      toast.success('Room deleted')
    } catch {
      toast.error('Failed to delete room')
    }
  }

  // ── Publish tour ───────────────────────────────────────────────────────────

  const handlePublish = async () => {
    if (!propertyId) return

    const unpanoramedRooms = rooms.filter((r) => !r.panorama_url)
    if (unpanoramedRooms.length > 0) {
      toast.error(`${unpanoramedRooms.length} room(s) are missing panoramas`)
      return
    }
    if (rooms.length === 0) {
      toast.error('Add at least one room before publishing')
      return
    }

    setPublishLoading(true)
    try {
      // Check if a tour already exists
      const { data: existing } = await supabase
        .from('tours')
        .select('id, public_slug')
        .eq('property_id', propertyId)
        .single()

      let slug: string
      if (existing) {
        // Update to published
        await supabase
          .from('tours')
          .update({ is_published: true })
          .eq('id', existing.id)
        slug = existing.public_slug
      } else {
        // Generate a new slug
        slug = `${propertyId.slice(0, 8)}-${Date.now().toString(36)}`
        const { error } = await supabase.from('tours').insert({
          property_id: propertyId,
          public_slug: slug,
          is_published: true,
        })
        if (error) throw error
      }

      await updateProperty.mutateAsync({ status: 'published' })
      setTourSlug(slug)
      setShowShareModal(true)
      toast.success('Tour published!')
    } catch {
      toast.error('Failed to publish tour')
    } finally {
      setPublishLoading(false)
    }
  }

  // ── Delete property ────────────────────────────────────────────────────────

  const handleDeleteProperty = async () => {
    if (!propertyId) return
    try {
      await deleteProperty.mutateAsync(propertyId)
      toast.success('Property deleted')
      navigate('/dashboard')
    } catch {
      toast.error('Failed to delete property')
    }
  }

  if (propLoading) {
    return (
      <DashboardLayout>
        <div className="flex items-center justify-center py-24">
          <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
        </div>
      </DashboardLayout>
    )
  }

  if (!property) {
    return (
      <DashboardLayout>
        <div className="text-center py-24">
          <p className="text-gray-500">Property not found.</p>
          <Link to="/dashboard" className="text-brand-600 mt-2 inline-block hover:underline">
            Back to dashboard
          </Link>
        </div>
      </DashboardLayout>
    )
  }

  const readyRooms = rooms.filter((r) => r.panorama_url).length
  const allReady = rooms.length > 0 && readyRooms === rooms.length

  return (
    <DashboardLayout
      breadcrumbs={[
        { label: 'Properties', href: '/dashboard' },
        { label: property.name },
      ]}
    >
      <div className="max-w-4xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex items-start gap-4">
          <Button
            variant="ghost"
            size="sm"
            icon={<ArrowLeft className="w-4 h-4" />}
            onClick={() => navigate('/dashboard')}
          >
            Back
          </Button>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-3 flex-wrap">
              <h1 className="text-2xl font-bold text-gray-900">{property.name}</h1>
              <Badge
                variant={
                  property.status === 'published'
                    ? 'success'
                    : property.status === 'draft'
                      ? 'warning'
                      : 'default'
                }
                className="capitalize"
              >
                {property.status}
              </Badge>
            </div>
            {property.address && (
              <p className="text-sm text-gray-500 mt-0.5">{property.address}</p>
            )}
          </div>

          <div className="flex gap-2 flex-shrink-0">
            {property.status === 'published' && tourSlug && (
              <Button
                variant="secondary"
                size="sm"
                icon={<Eye className="w-4 h-4" />}
                onClick={() => window.open(`/tour/${tourSlug}`, '_blank')}
              >
                Preview tour
              </Button>
            )}
            <Button
              size="sm"
              icon={<Globe className="w-4 h-4" />}
              loading={publishLoading}
              onClick={handlePublish}
              disabled={rooms.length === 0}
            >
              {property.status === 'published' ? 'Update & share' : 'Publish tour'}
            </Button>
          </div>
        </div>

        {/* Progress indicator */}
        {rooms.length > 0 && (
          <div className="flex items-center gap-3 bg-white rounded-xl border border-gray-200 p-4">
            <div className="flex-1">
              <div className="flex justify-between text-xs text-gray-500 mb-1.5">
                <span>Panoramas uploaded</span>
                <span>{readyRooms}/{rooms.length}</span>
              </div>
              <div className="h-1.5 bg-gray-100 rounded-full overflow-hidden">
                <div
                  className="h-full bg-brand-600 rounded-full transition-all duration-300"
                  style={{ width: `${(readyRooms / rooms.length) * 100}%` }}
                />
              </div>
            </div>
            {allReady && (
              <CheckCircle2 className="w-5 h-5 text-green-500 flex-shrink-0" />
            )}
          </div>
        )}

        {/* Rooms section */}
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Rooms</CardTitle>
              <p className="text-xs text-gray-500 mt-0.5">{rooms.length} room{rooms.length !== 1 ? 's' : ''}</p>
            </div>
            <Button
              size="sm"
              variant="secondary"
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setAddRoomOpen(true)}
            >
              Add room
            </Button>
          </CardHeader>

          {roomsLoading ? (
            <div className="flex items-center justify-center py-8">
              <Loader2 className="w-6 h-6 animate-spin text-brand-600" />
            </div>
          ) : rooms.length > 0 ? (
            <div className="space-y-2">
              {rooms.map((room, i) => (
                <RoomCard
                  key={room.id}
                  room={room}
                  index={i}
                  propertyId={propertyId!}
                  onDelete={() => handleDeleteRoom(room.id)}
                />
              ))}
            </div>
          ) : (
            <div className="text-center py-10">
              <Layers className="w-8 h-8 text-gray-300 mx-auto mb-2" />
              <p className="text-sm text-gray-500">No rooms yet</p>
              <p className="text-xs text-gray-400 mt-1">
                Add rooms and upload a 360° panorama for each one
              </p>
            </div>
          )}
        </Card>

        {/* Danger zone */}
        <Card className="border-red-100">
          <CardHeader>
            <CardTitle className="text-red-700">Danger zone</CardTitle>
          </CardHeader>
          <Button
            variant="danger"
            size="sm"
            icon={<Trash2 className="w-4 h-4" />}
            onClick={() => setDeleteConfirmOpen(true)}
          >
            Delete property
          </Button>
        </Card>
      </div>

      {/* Add room modal */}
      <Modal
        isOpen={addRoomOpen}
        onClose={() => { setAddRoomOpen(false); setNewRoomName('') }}
        title="Add room"
        footer={
          <>
            <Button variant="secondary" onClick={() => { setAddRoomOpen(false); setNewRoomName('') }}>
              Cancel
            </Button>
            <Button onClick={handleCreateRoom} loading={createRoom.isPending}>
              Add room
            </Button>
          </>
        }
      >
        <form onSubmit={handleCreateRoom} noValidate>
          <Input
            label="Room name"
            placeholder="e.g. Living Room, Master Bedroom, Kitchen"
            value={newRoomName}
            onChange={(e) => setNewRoomName(e.target.value)}
            required
            autoFocus
          />
        </form>
      </Modal>

      {/* Delete confirmation */}
      <Modal
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        title="Delete property?"
        size="sm"
        footer={
          <>
            <Button variant="secondary" onClick={() => setDeleteConfirmOpen(false)}>
              Cancel
            </Button>
            <Button variant="danger" onClick={handleDeleteProperty} loading={deleteProperty.isPending}>
              Delete permanently
            </Button>
          </>
        }
      >
        <p className="text-sm text-gray-600">
          This will permanently delete <strong>{property.name}</strong> along with all its rooms,
          panoramas, hotspots, and tour links. This action cannot be undone.
        </p>
      </Modal>

      {/* Share modal */}
      <Modal
        isOpen={showShareModal}
        onClose={() => setShowShareModal(false)}
        title="Tour published!"
        size="md"
        footer={
          <Button onClick={() => setShowShareModal(false)}>Done</Button>
        }
      >
        <div className="space-y-4">
          <p className="text-sm text-gray-600">
            Your tour is now live. Share this link with anyone — no login required to view.
          </p>
          {tourUrl && (
            <div className="flex items-center gap-2 bg-gray-50 rounded-lg px-3 py-2">
              <Globe className="w-4 h-4 text-gray-400 flex-shrink-0" />
              <input
                readOnly
                value={tourUrl}
                className="flex-1 bg-transparent text-sm text-gray-900 focus:outline-none min-w-0 truncate"
                onClick={(e) => (e.target as HTMLInputElement).select()}
              />
              <Button
                variant="ghost"
                size="sm"
                icon={<Copy className="w-3.5 h-3.5" />}
                onClick={() => {
                  navigator.clipboard.writeText(tourUrl)
                  toast.success('Link copied!')
                }}
              >
                Copy
              </Button>
            </div>
          )}
          <Button
            variant="secondary"
            className="w-full"
            icon={<Eye className="w-4 h-4" />}
            onClick={() => tourUrl && window.open(tourUrl, '_blank')}
          >
            Preview tour
          </Button>
        </div>
      </Modal>
    </DashboardLayout>
  )
}
