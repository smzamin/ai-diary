import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query'
import {pocketbase as pb} from '../services/pocketbase'
import {Mood} from '../components/ManageMoodsModal'

export const moodKeys = {
  all: ['moods'] as const,
}

export function useMoods() {
  return useQuery({
    queryKey: moodKeys.all,
    queryFn: async () => {
      const records = await pb.collection('moods').getFullList({
        sort: 'created',
      })
      return records as unknown as Mood[]
    },
    staleTime: 1000 * 60 * 30, // Moods don't change often, keep for 30 mins
  })
}

export function useCreateMood() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (data: {name: string; user: string}) =>
      pb.collection('moods').create(data),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: moodKeys.all})
    },
  })
}

export function useDeleteMood() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => pb.collection('moods').delete(id),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: moodKeys.all})
    },
  })
}
