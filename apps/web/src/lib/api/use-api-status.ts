import { useReadiness } from '@/lib/api/health'

export type ApiStatus = 'checking' | 'online' | 'offline'

export function useApiStatus(): ApiStatus {
  const { isPending, isError } = useReadiness()
  if (isPending) return 'checking'
  return isError ? 'offline' : 'online'
}
