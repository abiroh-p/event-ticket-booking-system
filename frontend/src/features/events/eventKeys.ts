import type { EventSearchParams } from '../../types/api'

export const eventKeys = {
  all: ['events'] as const,

  lists: () => [...eventKeys.all, 'list'] as const,

  list: (userId: number | null) =>
    [...eventKeys.lists(), userId] as const,

  searches: () => [...eventKeys.all, 'search'] as const,

  search: (
    userId: number | null,
    params: EventSearchParams,
  ) =>
    [...eventKeys.searches(), userId, params] as const,
}
