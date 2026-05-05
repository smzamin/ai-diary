import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query'
import {diaryService} from '../services/pocketbase'
import {useDiaryStore} from '../store/useDiaryStore'
import {useEffect} from 'react'

export const diaryKeys = {
  all: ['diary'] as const,
  lists: () => [...diaryKeys.all, 'list'] as const,
  list: (userId: string) => [...diaryKeys.lists(), {userId}] as const,
  details: () => [...diaryKeys.all, 'detail'] as const,
  detail: (id: string) => [...diaryKeys.details(), id] as const,
}

export function useDiaryEntries(userId?: string) {
  const setEntries = useDiaryStore((state) => state.setEntries)
  const query = useQuery({
    queryKey: diaryKeys.list(userId || ''),
    queryFn: () => diaryService.listEntries(userId),
    enabled: !!userId,
  })

  // Sync with global store when data arrives
  useEffect(() => {
    if (query.data) {
      setEntries(query.data as any)
    }
  }, [query.data, setEntries])

  return query
}

export function useDiaryEntry(id?: string) {
  return useQuery({
    queryKey: diaryKeys.detail(id || ''),
    queryFn: () => diaryService.getEntry(id!),
    enabled: !!id,
  })
}

export function useCreateEntry() {
  const queryClient = useQueryClient()
  const addEntry = useDiaryStore((state) => state.addEntry)

  return useMutation({
    mutationFn: (data: any) => diaryService.createEntry(data),
    onSuccess: (data) => {
      // Add to global store immediately
      addEntry(data as any)
      // Invalidate everything diary related to be safe
      queryClient.invalidateQueries({queryKey: diaryKeys.all})
    },
  })
}

export function useUpdateEntry() {
  const queryClient = useQueryClient()
  const updateEntry = useDiaryStore((state) => state.updateEntry)

  return useMutation({
    mutationFn: ({id, data}: {id: string; data: any}) =>
      diaryService.updateEntry(id, data),
    onSuccess: (data) => {
      // Update global store
      updateEntry(data.id, data as any)
      // Invalidate list and update specific detail
      queryClient.invalidateQueries({queryKey: diaryKeys.lists()})
      queryClient.setQueryData(diaryKeys.detail(data.id), data)
    },
  })
}

export function useDeleteEntry() {
  const queryClient = useQueryClient()
  const deleteEntry = useDiaryStore((state) => state.deleteEntry)

  return useMutation({
    mutationFn: (id: string) => diaryService.deleteEntry(id),
    onSuccess: (_, id) => {
      // Remove from global store
      deleteEntry(id)
      // Invalidate list and remove specific detail
      queryClient.invalidateQueries({queryKey: diaryKeys.lists()})
      queryClient.removeQueries({queryKey: diaryKeys.detail(id)})
    },
  })
}
