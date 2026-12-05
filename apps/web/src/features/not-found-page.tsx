import { Compass } from 'lucide-react'
import { Link } from 'react-router'

import { EmptyState } from '@/components/empty-state'
import { Button } from '@/components/ui/button'

export function NotFoundPage() {
  return (
    <EmptyState
      icon={Compass}
      title="Page not found"
      description="The page you are looking for does not exist or has moved."
    >
      <Button asChild>
        <Link to="/">Back to dashboard</Link>
      </Button>
    </EmptyState>
  )
}
