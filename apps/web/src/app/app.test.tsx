import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'

import { mockFetchJson, renderApp } from '@/test/render'

const readiness = { status: 'ok', database: 'ok', version: '0.1.0', environment: 'test' }

describe('application shell', () => {
  beforeEach(() => {
    mockFetchJson(200, readiness)
  })

  it('shows every primary navigation destination', () => {
    renderApp()
    const nav = screen.getAllByRole('navigation', { name: 'Main' })[0]
    if (!nav) throw new Error('navigation not rendered')
    for (const label of [
      'Dashboard',
      'Transactions',
      'Accounts',
      'Budgets',
      'Financial Simulator',
      'Settings',
    ]) {
      expect(within(nav).getByRole('link', { name: label })).toBeInTheDocument()
    }
  })

  it('navigates between pages from the sidebar', async () => {
    const user = userEvent.setup()
    renderApp()
    expect(screen.getByRole('heading', { level: 1, name: 'Dashboard' })).toBeInTheDocument()

    await user.click(screen.getAllByRole('link', { name: 'Budgets' })[0] as HTMLElement)

    expect(screen.getByRole('heading', { level: 1, name: 'Budgets' })).toBeInTheDocument()
    expect(screen.getAllByRole('link', { name: 'Budgets' })[0]).toHaveAttribute(
      'aria-current',
      'page',
    )
  })

  it('renders a not-found page for unknown routes', () => {
    renderApp('/unknown')
    expect(screen.getByRole('heading', { name: 'Page not found' })).toBeInTheDocument()
  })

  it('switches to the dark theme and persists the choice', async () => {
    const user = userEvent.setup()
    renderApp('/settings')

    await user.click(screen.getByRole('radio', { name: 'Dark' }))

    expect(document.documentElement).toHaveClass('dark')
    expect(localStorage.getItem('spendiq-theme')).toBe('dark')
  })

  it('changes theme with arrow keys in the theme radio group', async () => {
    const user = userEvent.setup()
    renderApp('/settings')

    await user.click(screen.getByRole('radio', { name: 'Light' }))
    await user.keyboard('{ArrowRight}')

    expect(screen.getByRole('radio', { name: 'Dark' })).toBeChecked()
    expect(document.documentElement).toHaveClass('dark')
  })
})
