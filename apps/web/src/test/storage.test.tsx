import { screen } from '@testing-library/react'

import { mockFetchJson, renderApp } from '@/test/render'

it('renders when browser storage is blocked', () => {
  mockFetchJson(200, { status: 'ok', database: 'ok', version: '0.1.0', environment: 'test' })
  vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
    throw new DOMException('Blocked', 'SecurityError')
  })
  renderApp()
  expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()
})
