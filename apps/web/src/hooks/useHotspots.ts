import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { HotspotInsert } from '@inview/shared'

export function useHotspots(fromRoomId: string) {
  return useQuery({
    queryKey: ['hotspots', fromRoomId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from('hotspots')
        .select('*')
        .eq('from_room_id', fromRoomId)

      if (error) throw error
      return data
    },
    enabled: Boolean(fromRoomId),
  })
}

export function useCreateHotspot() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (values: HotspotInsert) => {
      const { data, error } = await supabase
        .from('hotspots')
        .insert(values)
        .select()
        .single()

      if (error) throw error
      return data
    },
    onSuccess: (_data, variables) => {
      queryClient.invalidateQueries({ queryKey: ['hotspots', variables.from_room_id] })
    },
  })
}

export function useDeleteHotspot(fromRoomId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: async (hotspotId: string) => {
      const { error } = await supabase.from('hotspots').delete().eq('id', hotspotId)
      if (error) throw error
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['hotspots', fromRoomId] })
    },
  })
}
