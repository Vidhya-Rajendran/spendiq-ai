import { screen } from '@testing-library/react'

import { mockFetchJson, renderApp } from '@/test/render'

describe('backend connectivity', () => {
  it('calls the readiness endpoint and reports a connected API and database', async () => {
    const fetchMock = mockFetchJson(200, {
      status: 'ok',
      database: 'ok',
      version: '0.1.0',
      environment: 'development',
    })
    renderApp('/settings')

    expect(await screen.findByRole('status', { name: 'API connected' })).toBeInTheDocument()
    expect(screen.getByText('0.1.0')).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledWith(
      '/api/v1/health/ready',
      expect.objectContaining({ credentials: 'same-origin' }),
    )
  })

  it('reports the API as unavailable when readiness fails', async () => {
    mockFetchJson(503, {
      title: 'Service Unavailable',
      status: 503,
      detail: 'Database unavailable.',
    })
    renderApp('/settings')

    expect(await screen.findByRole('status', { name: 'API unavailable' })).toBeInTheDocument()
    expect(screen.getByText('Database unavailable.')).toBeInTheDocument()
  })
})
