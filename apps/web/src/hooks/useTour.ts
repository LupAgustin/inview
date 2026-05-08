import { useQuery } from '@tanstack/react-query'
import { supabase } from '../lib/supabase'
import type { TourWithProperty } from '@inview/shared'

export function useTourBySlug(slug: string) {
  return useQuery({
    queryKey: ['tour', slug],
    queryFn: async (): Promise<TourWithProperty> => {
      const { data, error } = await supabase
        .from('tours')
        .select(
          `
          *,
          property:properties!tours_property_id_fkey(
            *,
            rooms(
              *,
              hotspots:hotspots!hotspots_from_room_id_fkey(*)
            )
          )
        `,
        )
        .eq('public_slug', slug)
        .eq('is_published', true)
        .single()

      if (error) throw error
      // Sort rooms by order_index
      if (data.property?.rooms) {
        data.property.rooms.sort((a, b) => a.order_index - b.order_index)
      }
      return data as TourWithProperty
    },
    enabled: Boolean(slug),
    staleTime: 1000 * 60 * 10, // 10 minutes — public tours change infrequently
  })
}
