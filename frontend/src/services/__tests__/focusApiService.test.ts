import { beforeEach, describe, expect, it, vi } from 'vitest'

const { get } = vi.hoisted(() => ({
  get: vi.fn(),
}))

vi.mock('@/services/api', () => ({
  apiClient: { get },
}))

import { focusApiService } from '../focusApiService'

const RANGE = {
  from: '2026-08-15T08:00:00+09:00',
  to: '2026-08-15T09:00:00+09:00',
}

describe('focusApiService', () => {
  beforeEach(() => {
    get.mockImplementation((url: string) => {
      if (url === '/alarms') {
        return Promise.resolve({
          data: [{ id: 50001, cameraId: 1, type: 'entry_zone_jam', severity: 'high', description: 'Entry zone event', timestamp: new Date('2026-08-15T08:55:00+09:00'), acknowledged: false, metadata: {}, clipBeforeSeconds: 10, clipAfterSeconds: 20 }],
        })
      }
      if (url === '/cameras/1/events') {
        return Promise.resolve({
          data: {
            content: [{ id: 50001, cameraId: 1, type: 'entry_zone_jam', severity: 'high', description: 'Entry zone event', timestamp: new Date('2026-08-15T08:55:00+09:00'), acknowledged: false, metadata: {}, clipBeforeSeconds: 10, clipAfterSeconds: 20 }],
            totalElements: 1,
            totalPages: 1,
            currentPage: 0,
            pageSize: 50,
          },
        })
      }
      if (url === '/events/50001') {
        return Promise.resolve({
          data: {
            id: 50001,
            cameraId: 1,
            type: 'entry_zone_jam',
            severity: 'high',
            description: 'Entry zone event',
            timestamp: new Date('2026-08-15T08:55:00+09:00'),
            acknowledged: false,
            metadata: {},
            clipBeforeSeconds: 10,
            clipAfterSeconds: 20,
          },
        })
      }
      if (url === '/cameras/1/playback') {
        return Promise.resolve({
          success: true,
          data: {
            cameraId: 1,
            playbackUrl: 'https://media.test/playback/camera-1.m3u8',
            playbackProtocol: 'hls',
            sessionId: 'session-1',
            expiresAt: '2026-08-15T09:15:00+09:00',
            availableFrom: '2026-08-15T08:00:00+09:00',
            availableTo: '2026-08-15T09:00:00+09:00',
            seekable: true,
            preRollSeconds: 10,
            timelineSegments: [
              {
                from: '2026-08-15T08:00:00+09:00',
                to: '2026-08-15T08:30:00+09:00',
                status: 'available',
                seekable: true,
              },
              {
                from: '2026-08-15T08:30:00+09:00',
                to: '2026-08-15T08:35:00+09:00',
                status: 'gap',
                seekable: false,
              },
            ],
          },
          timestamp: '2026-08-15T09:00:00+09:00',
        })
      }
      return Promise.resolve({
        data: {
          id: 1,
          name: 'Entry Zone CAM-01',
          location: 'Line 1',
          zone: 'Entry Zone',
          streamUrl: 'https://media.test/camera-1.m3u8',
          streamProtocol: 'hls',
          status: 'online',
          recordingEnabled: true,
          lastSeen: '2026-10-05T00:00:00Z',
        },
      })
    })
  })

  it('exposes camera focus metadata through the focus facade', async () => {
    const response = await focusApiService.getCameraFocus(1)

    expect(response.success).toBe(true)
    expect(response.data?.cameraId).toBe(1)
  })

  it('exposes live stream through the focus facade', async () => {
    const response = await focusApiService.getCameraLiveStream(1)

    expect(response.success).toBe(true)
    expect(response.data?.streamUrl).toEqual(expect.any(String))
  })

  it('exposes playback through the focus facade', async () => {
    const response = await focusApiService.getCameraPlayback(1, RANGE, 'https://media.test/playback/video6.mp4')

    expect(response.success).toBe(true)
    expect(response.data?.playbackProtocol).toBe('mp4')
    expect(response.data?.playbackUrl).toContain('/playback/video6.mp4')
    expect(response.data?.timelineSegments).toEqual(
      expect.arrayContaining([expect.objectContaining({ status: 'available' })])
    )
  })

  it('exposes camera events through the focus facade', async () => {
    const response = await focusApiService.getCameraEvents(1, RANGE)

    expect(response.success).toBe(true)
    expect(response.data?.content[0]?.eventId).toBe(50001)
  })

  it('exposes active alerts through the focus facade', async () => {
    const response = await focusApiService.getActiveAlerts(1)

    expect(response.success).toBe(true)
    expect(response.data?.[0]?.relatedEventId).toBe(50001)
  })

  it('exposes event detail through the focus facade', async () => {
    const response = await focusApiService.getEventDetail(50001)

    expect(response.success).toBe(true)
    expect(response.data?.playbackHint?.seekAt).toBe('2026-08-14T23:55:00.000Z')
  })
})
