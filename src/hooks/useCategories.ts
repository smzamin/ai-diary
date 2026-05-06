import {useQuery, useMutation, useQueryClient} from '@tanstack/react-query'
import {categoriesService, Category} from '../services/pocketbase'

export const categoryKeys = {
  all: ['categories'] as const,
}

export function useCategories() {
  return useQuery({
    queryKey: categoryKeys.all,
    queryFn: async () => {
      const records = await categoriesService.getCategories()
      return records as Category[]
    },
    staleTime: 1000 * 60 * 30, // Categories don't change often, keep for 30 mins
  })
}

export function useCreateCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({name, user}: {name: string; user: string}) =>
      categoriesService.createCategory(name, user),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: categoryKeys.all})
    },
  })
}

export function useDeleteCategory() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => categoriesService.deleteCategory(id),
    onSuccess: () => {
      queryClient.invalidateQueries({queryKey: categoryKeys.all})
    },
  })
}
