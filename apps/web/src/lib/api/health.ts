import { useQuery } from '@tanstack/react-query'
import { z } from 'zod'

import { apiGet } from '@/lib/api/client'

export const readinessSchema = z.object({
  status: z.literal('ok'),
  database: z.literal('ok'),
  version: z.string(),
  environment: z.string(),
})

export type Readiness = z.infer<typeof readinessSchema>

export function useReadiness() {
  return useQuery({
    queryKey: ['health', 'ready'],
    queryFn: ({ signal }) => apiGet('/health/ready', readinessSchema, signal),
    refetchInterval: 30_000,
    retry: false,
  })
}
