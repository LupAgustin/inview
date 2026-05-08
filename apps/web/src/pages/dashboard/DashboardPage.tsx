import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Plus, Building2, MapPin, ChevronRight, Loader2 } from 'lucide-react'
import DashboardLayout from '../../components/layout/DashboardLayout'
import { Card } from '../../components/ui/Card'
import Button from '../../components/ui/Button'
import Input from '../../components/ui/Input'
import Modal from '../../components/ui/Modal'
import Badge from '../../components/ui/Badge'
import { useProperties, useCreateProperty } from '../../hooks/useProperties'
import type { Property, PropertyStatus } from '@inview/shared'
import toast from 'react-hot-toast'

const statusBadgeVariant: Record<PropertyStatus, 'default' | 'success' | 'warning'> = {
  draft: 'warning',
  published: 'success',
  archived: 'default',
}

function PropertyCard({ property }: { property: Property }) {
  const navigate = useNavigate()

  return (
    <Card
      hover
      onClick={() => navigate(`/dashboard/properties/${property.id}`)}
      className="flex flex-col gap-3"
    >
      {/* Thumbnail placeholder */}
      <div className="h-36 bg-gradient-to-br from-brand-100 to-brand-200 rounded-lg flex items-center justify-center flex-shrink-0">
        <Building2 className="w-10 h-10 text-brand-400" />
      </div>

      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="font-semibold text-gray-900 truncate">{property.name}</h3>
          {property.address && (
            <p className="text-xs text-gray-500 flex items-center gap-1 mt-0.5 truncate">
              <MapPin className="w-3 h-3 flex-shrink-0" />
              {property.address}
            </p>
          )}
        </div>
        <Badge variant={statusBadgeVariant[property.status]} className="flex-shrink-0 capitalize">
          {property.status}
        </Badge>
      </div>

      <div className="flex items-center justify-between text-xs text-gray-400 mt-auto pt-2 border-t border-gray-100">
        <span>
          {new Date(property.created_at).toLocaleDateString('en-US', {
            month: 'short',
            day: 'numeric',
            year: 'numeric',
          })}
        </span>
        <ChevronRight className="w-4 h-4" />
      </div>
    </Card>
  )
}

function CreatePropertyModal({
  isOpen,
  onClose,
}: {
  isOpen: boolean
  onClose: () => void
}) {
  const [name, setName] = useState('')
  const [address, setAddress] = useState('')
  const [errors, setErrors] = useState<{ name?: string }>({})
  const createProperty = useCreateProperty()

  const validate = (): boolean => {
    const e: typeof errors = {}
    if (!name.trim()) e.name = 'Property name is required'
    setErrors(e)
    return Object.keys(e).length === 0
  }

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return

    try {
      await createProperty.mutateAsync({ name: name.trim(), address: address.trim() || null })
      toast.success('Property created!')
      setName('')
      setAddress('')
      setErrors({})
      onClose()
    } catch {
      toast.error('Failed to create property. Please try again.')
    }
  }

  const handleClose = () => {
    setName('')
    setAddress('')
    setErrors({})
    onClose()
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={handleClose}
      title="New property"
      footer={
        <>
          <Button variant="secondary" onClick={handleClose}>
            Cancel
          </Button>
          <Button
            onClick={handleSubmit}
            loading={createProperty.isPending}
          >
            Create property
          </Button>
        </>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        <Input
          label="Property name"
          placeholder="e.g. Sunset Villa — Unit 3B"
          value={name}
          onChange={(e) => setName(e.target.value)}
          error={errors.name}
          required
          autoFocus
        />
        <Input
          label="Address"
          placeholder="123 Main St, City, State"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
          hint="Optional — displayed in the tour header"
        />
      </form>
    </Modal>
  )
}

export default function DashboardPage() {
  const [createModalOpen, setCreateModalOpen] = useState(false)
  const { data: properties, isLoading, error } = useProperties()

  return (
    <DashboardLayout breadcrumbs={[{ label: 'Properties' }]}>
      <div className="max-w-6xl mx-auto">
        {/* Page header */}
        <div className="flex items-center justify-between mb-6">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Properties</h1>
            <p className="text-sm text-gray-500 mt-0.5">
              {properties?.length ?? 0} propert{properties?.length === 1 ? 'y' : 'ies'} total
            </p>
          </div>
          <Button
            icon={<Plus className="w-4 h-4" />}
            onClick={() => setCreateModalOpen(true)}
          >
            New property
          </Button>
        </div>

        {/* Content */}
        {isLoading ? (
          <div className="flex items-center justify-center py-24">
            <Loader2 className="w-8 h-8 animate-spin text-brand-600" />
          </div>
        ) : error ? (
          <div className="text-center py-24 text-red-600">
            <p>Failed to load properties. Please refresh the page.</p>
          </div>
        ) : properties && properties.length > 0 ? (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {properties.map((property) => (
              <PropertyCard key={property.id} property={property} />
            ))}
          </div>
        ) : (
          /* Empty state */
          <div className="text-center py-24">
            <div className="w-16 h-16 bg-brand-50 rounded-2xl flex items-center justify-center mx-auto mb-4">
              <Building2 className="w-8 h-8 text-brand-500" />
            </div>
            <h3 className="text-lg font-semibold text-gray-900 mb-1">No properties yet</h3>
            <p className="text-gray-500 text-sm mb-6 max-w-xs mx-auto">
              Create your first property and start building immersive 360° tours.
            </p>
            <Button
              icon={<Plus className="w-4 h-4" />}
              onClick={() => setCreateModalOpen(true)}
            >
              Create first property
            </Button>
          </div>
        )}
      </div>

      <CreatePropertyModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
      />
    </DashboardLayout>
  )
}
