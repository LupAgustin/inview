import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { RoomInsert, RoomUpdate } from '@inview/shared'

export function useRooms(propertyId: string) {
  return useQuery({
    queryKey: ['rooms', propertyId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('rooms')
        .select('*')
        .eq('property_id', propertyId)
        .order('order_index', { ascending: true })

      if (error) throw error
      return data
    },
    enabled: Boolean(propertyId),
  })
}

export function useRoom(roomId: string) {
  return useQuery({
    queryKey: ['rooms', 'single', roomId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('rooms')
        .select('*')
        .eq('id', roomId)
        .single()

      if (error) throw error
      return data
    },
    enabled: Boolean(roomId),
  })
}

export function useCreateRoom() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (values: RoomInsert) => {
      const { data, error } = await supabase
        .from('rooms')
        .insert(values)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['rooms', variables.property_id] })
    },
  })
}

export function useUpdateRoom(roomId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (values: RoomUpdate) => {
      const { data, error } = await supabase
        .from('rooms')
        .update(values)
        .eq('id', roomId)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (data) => {
      queryClient.invalidateQueries({ queryKey: ['rooms', data.property_id] })
      queryClient.invalidateQueries({ queryKey: ['rooms', 'single', roomId] })
    },
  })
}

export function useDeleteRoom(propertyId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (roomId: string) => {
      const { error } = await supabase.from('rooms').delete().eq('id', roomId)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['rooms', propertyId] })
    },
  })
}

/**
 * Upload a panorama image to Supabase Storage and returns the public URL.
 */
export function useUploadPanorama() {
  return useMutation({
    mutationFn: async ({ roomId, file }: { roomId: string; file: File }) => {
      const extension = file.name.split('.').pop() ?? 'jpg'
      const path = `panoramas/${roomId}.${extension}`

      const { error: uploadError } = await supabase.storage
        .from('panoramas')
        .upload(path, file, { upsert: true, contentType: file.type })

      if (uploadError) throw uploadError

      const {
        data: { publicUrl },
      } = supabase.storage.from('panoramas').getPublicUrl(path)

      return publicUrl
    },
  })
}
