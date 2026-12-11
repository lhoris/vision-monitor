import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { I18nextProvider } from 'react-i18next'
import { Provider } from 'react-redux'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import i18n from '@/i18n'
import { Events } from '@/pages/Events'
import { store } from '@/store'
import { fetchEvents, setFilter } from '@/store/slices/eventSlice'
import { alarmService } from '@/services/alarmService'
import type { Event } from '@/types'

const alarmFixtures: Event[] = [
  {
    id: 11,
    cameraId: 1,
    type: 'motion_detected',
    severity: 'critical',
    description: 'Motion detected',
    timestamp: new Date('2026-09-21T09:00:00Z'),
    acknowledged: false,
  },
  {
    id: 12,
    cameraId: 2,
    type: 'camera_offline',
    severity: 'medium',
    description: 'Camera lost connection',
    timestamp: new Date('2026-09-21T08:00:00Z'),
    acknowledged: true,
  },
]

describe('Events', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('en')
    localStorage.removeItem('alarmAcknowledgements')
    vi.spyOn(alarmService, 'getHistory').mockResolvedValue([])
    vi.spyOn(alarmService, 'acknowledge').mockResolvedValue({ ...alarmFixtures[0], acknowledged: true })
    store.dispatch(setFilter({}))
    store.dispatch(fetchEvents.fulfilled({
      content: alarmFixtures,
      totalElements: alarmFixtures.length,
      totalPages: 1,
      currentPage: 0,
      pageSize: 100,
    }, 'events-test', undefined))
  })

  afterEach(async () => {
    cleanup()
    store.dispatch(fetchEvents.fulfilled({
      content: [], totalElements: 0, totalPages: 0, currentPage: 0, pageSize: 100,
    }, 'events-test-reset', undefined))
    await i18n.changeLanguage('en')
    vi.restoreAllMocks()
  })

  const renderEvents = () => render(
    <Provider store={store}>
      <I18nextProvider i18n={i18n}><Events /></I18nextProvider>
    </Provider>
  )

  it('shows localized alarm details and acknowledges without implying equipment control', async () => {
    renderEvents()

    expect(screen.getByRole('button', { name: 'Motion Detected' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Query' })).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: 'All' }))
    fireEvent.click(screen.getByRole('button', { name: 'Motion Detected' }))
    expect(screen.getByText(/does not issue equipment-control commands/i)).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Acknowledge alarm' }))
    await waitFor(() => expect(screen.getAllByText('Acknowledged').length).toBeGreaterThan(0))
  })

  it('removes an acknowledged alarm from the unacknowledged list', async () => {
    renderEvents()

    fireEvent.click(screen.getByRole('button', { name: 'Unacknowledged' }))
    expect(screen.getByRole('button', { name: 'Motion Detected' })).toBeInTheDocument()

    fireEvent.click(screen.getByRole('button', { name: 'Acknowledge' }))
    fireEvent.click(screen.getByRole('button', { name: 'Acknowledge alarm' }))

    await waitFor(() => expect(screen.queryByRole('button', { name: 'Motion Detected' })).not.toBeInTheDocument())
  })

  it('switches the alarm screen to Korean', async () => {
    renderEvents()
    expect(screen.getByRole('button', { name: 'Motion Detected' })).toBeInTheDocument()
    await act(async () => { await i18n.changeLanguage('ko') })

    expect(await screen.findByRole('heading', { name: '알람' })).toBeInTheDocument()
    expect(screen.getAllByText('움직임 감지').length).toBeGreaterThan(0)
    fireEvent.click(screen.getByRole('button', { name: '움직임 감지' }))
    expect(screen.getByText(/설비 제어 명령을 실행하거나 원인을 해소하지는 않습니다/)).toBeInTheDocument()
  })

  it('restores an acknowledged alarm after confirmation', async () => {
    vi.spyOn(alarmService, 'unacknowledge').mockResolvedValue({ ...alarmFixtures[1], acknowledged: false })
    renderEvents()

    fireEvent.click(screen.getByRole('button', { name: 'Acknowledged' }))
    fireEvent.click(screen.getAllByRole('button', { name: 'Unacknowledge' }).at(-1)!)
    expect(screen.getByRole('dialog')).toBeInTheDocument()
    fireEvent.click(screen.getAllByRole('button', { name: 'Unacknowledge' }).at(-1)!)

    await waitFor(() => expect(screen.getByText('The alarm was returned to unacknowledged status.')).toBeInTheDocument())
    expect(alarmService.unacknowledge).toHaveBeenCalledWith(12)
  })
})
