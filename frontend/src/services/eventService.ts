/**
 * Event Service
 */

import { apiClient } from './api'
import { getResponseData, withServiceFallback } from './serviceUtils'
import { parseAlarmTimestamp } from './alarmService'
import type { ApiResponse } from '@/types/api'
import type {
  ActiveAlertDto,
  AcknowledgeEventDto,
  CameraEventListDto,
  EventDetailDto,
} from '@/types/cameraFocus'
import type { CameraEventsRange } from '@/types/cameraFocus'
import type { Event, AlertSetting, PaginatedResponse } from '@/types'
import { createAlarmPlaybackRange, normalizeAlarmClipSeconds } from '@/components/CameraFocus/alarmClipWindow'

interface EventQueryParams {
  page?: number
  size?: number
  cameraId?: number
  severity?: string
  startDate?: string
  endDate?: string
  [key: string]: unknown
}

class EventService {
  async getEvents(params?: EventQueryParams): Promise<PaginatedResponse<Event> | null> {
    try {
      const response = await apiClient.get<PaginatedResponse<Event>>('/events', params || {})
      const data = getResponseData(response, null)
      if (!data) return null
      return {
        ...data,
        content: data.content.map((event) => ({
          ...event,
          timestamp: new Date(event.timestamp),
        })),
      }
    } catch (error) {
      console.error('Failed to fetch events:', error)
      return null
    }
  }

  async getEventDetail(eventId: number): Promise<Event | null> {
    return withServiceFallback(
      async () => {
        const event = getResponseData(await apiClient.get<Event>(`/events/${eventId}`), null)
        return event ? normalizeEvent(event) : null
      },
      null,
      'Failed to fetch event detail:'
    )
  }

  async getCameraEvents(
    cameraId: number,
    params?: Omit<EventQueryParams, 'cameraId'>
  ): Promise<PaginatedResponse<Event> | null> {
    return withServiceFallback(
      async () =>
        normalizeEventPage(getResponseData(
          await apiClient.get<PaginatedResponse<Event>>(`/cameras/${cameraId}/events`, params || {}),
          null
        )),
      null,
      'Failed to fetch camera events:'
    )
  }

  async getCameraFocusEvents(
    cameraId: number,
    range: CameraEventsRange,
  ): Promise<ApiResponse<CameraEventListDto>> {
    try {
      if (import.meta.env.DEV) console.log('[AlarmHistory] request', { cameraId, range })
      const response = await apiClient.get<Event[]>('/alarms')
      const rawAlarms = getResponseData(response, [])
      const normalizedAlarms = rawAlarms.map(normalizeEvent)
      const cameraAlarms = normalizedAlarms.filter((event) => event.cameraId === cameraId)
      const rangeAlarms = cameraAlarms.filter((event) => {
          const occurredAt = event.timestamp.getTime()
          const from = new Date(range.from).getTime()
          const to = new Date(range.to).getTime()
          return Number.isFinite(occurredAt) && (!Number.isFinite(from) || occurredAt >= from) && (!Number.isFinite(to) || occurredAt <= to)
        })
      const alarms = rangeAlarms
        .filter((event) => !range.severity || event.severity === range.severity)
        .filter((event) => !range.status || (range.status === 'acknowledged' ? event.acknowledged : !event.acknowledged))
      if (import.meta.env.DEV) {
        console.log('[AlarmHistory] response', {
          success: response.success,
          rawCount: rawAlarms.length,
          cameraMatches: cameraAlarms.length,
          rangeMatches: rangeAlarms.length,
          finalMatches: alarms.length,
          cameraIds: [...new Set(normalizedAlarms.map((event) => event.cameraId))],
          timestamps: normalizedAlarms.map((event) => ({ id: event.id, cameraId: event.cameraId, timestamp: event.timestamp.toISOString() })),
        })
        console.table(rawAlarms.map((event) => ({
          id: event.id,
          cameraId: event.cameraId,
          timestamp: event.timestamp,
          type: event.type,
        })))
        console.debug({ cameraId, range, total: rawAlarms.length, cameraMatches: cameraAlarms.length, rangeMatches: rangeAlarms.length, finalMatches: alarms.length })
        debugger
      }
      const content = alarms.map(toCameraEventDto)
      return {
        success: true,
        data: { content, page: 0, size: content.length, totalElements: content.length },
        timestamp: new Date().toISOString(),
      }
    } catch (error) {
      console.error('Failed to fetch camera alarm history:', error)
      return { success: false, error: 'CAMERA_EVENTS_UNAVAILABLE', message: 'Camera event history is unavailable.', timestamp: new Date().toISOString() }
    }
  }

  async getActiveCameraAlerts(cameraId: number): Promise<ApiResponse<ActiveAlertDto[]>> {
    try {
      const alarms = getResponseData(await apiClient.get<Event[]>('/alarms'), [])
        .map(normalizeEvent)
        .filter((event) => event.cameraId === cameraId)
        .filter((event) => event.severity === 'high' || event.severity === 'critical')
        .filter((event) => !event.acknowledged)
        .map(toActiveAlertDto)
      return {
        success: true,
        data: alarms,
        timestamp: new Date().toISOString(),
      }
    } catch {
      return {
        success: false,
        error: 'CAMERA_ALERTS_UNAVAILABLE',
        message: 'Active camera alerts are unavailable.',
        timestamp: new Date().toISOString(),
      }
    }
  }

  async getFocusEventDetail(eventId: number): Promise<ApiResponse<EventDetailDto>> {
    const event = await this.getEventDetail(eventId)
    if (!event) {
      return {
        success: false,
        error: 'EVENT_DETAIL_UNAVAILABLE',
        message: 'Event detail is unavailable.',
        timestamp: new Date().toISOString(),
      }
    }
    const clipWindow = createAlarmPlaybackRange(event.timestamp, event.clipBeforeSeconds, event.clipAfterSeconds)
    return {
      success: true,
      data: {
        ...toCameraEventDto(event),
        playbackHint: clipWindow
          ? {
              from: clipWindow.from,
              to: clipWindow.to,
              seekAt: clipWindow.seekAt,
              clipWindow: { ...clipWindow, source: 'alarm-rule' },
            }
          : null,
      },
      timestamp: new Date().toISOString(),
    }
  }

  async acknowledgeFocusEvent(eventId: number): Promise<ApiResponse<AcknowledgeEventDto>> {
    const event = await this.acknowledgeEvent(eventId)
    if (!event) {
      return {
        success: false,
        error: 'EVENT_ACKNOWLEDGE_UNAVAILABLE',
        message: 'Event acknowledgement is unavailable.',
        timestamp: new Date().toISOString(),
      }
    }
    return {
      success: true,
      data: {
        eventId: event.id,
        status: 'acknowledged',
        acknowledgedBy: 0,
        acknowledgedAt: new Date().toISOString(),
      },
      timestamp: new Date().toISOString(),
    }
  }

  async acknowledgeEvent(eventId: number): Promise<Event | null> {
    return withServiceFallback(
      async () => requireData(await apiClient.put<Event>(`/alarms/${eventId}/acknowledge`), 'Acknowledged alarm was not returned'),
      null,
      'Failed to acknowledge alarm:'
    )
  }

  async acknowledgeEvents(eventIds: number[]): Promise<boolean> {
    return withServiceFallback(
      async () => {
        await apiClient.post('/events/acknowledge', { eventIds })
        return true
      },
      false,
      'Failed to acknowledge events:'
    )
  }

  async deleteEvent(eventId: number): Promise<boolean> {
    return withServiceFallback(
      async () => {
        await apiClient.delete(`/events/${eventId}`)
        return true
      },
      false,
      'Failed to delete event:'
    )
  }

  async deleteEvents(eventIds: number[]): Promise<boolean> {
    return withServiceFallback(
      async () => {
        await apiClient.post('/events/delete', { eventIds })
        return true
      },
      false,
      'Failed to delete events:'
    )
  }

  async getAlertSettings(cameraId?: number): Promise<AlertSetting[]> {
    return withServiceFallback(
      async () => {
        const url = cameraId ? `/alerts/settings/${cameraId}` : '/alerts/settings'
        return getResponseData(await apiClient.get<AlertSetting[]>(url), [])
      },
      [],
      'Failed to fetch alert settings:'
    )
  }

  async createAlertSetting(setting: Omit<AlertSetting, 'id'>): Promise<AlertSetting | null> {
    return withServiceFallback(
      async () => requireData(await apiClient.post<AlertSetting>('/alerts/settings', setting), 'Created alert setting was not returned'),
      null,
      'Failed to create alert setting:'
    )
  }

  async updateAlertSetting(id: number, setting: Partial<AlertSetting>): Promise<AlertSetting | null> {
    return withServiceFallback(
      async () => requireData(await apiClient.put<AlertSetting>(`/alerts/settings/${id}`, setting), 'Updated alert setting was not returned'),
      null,
      'Failed to update alert setting:'
    )
  }

  async deleteAlertSetting(id: number): Promise<boolean> {
    return withServiceFallback(
      async () => {
        await apiClient.delete(`/alerts/settings/${id}`)
        return true
      },
      false,
      'Failed to delete alert setting:'
    )
  }
}

function requireData<T>(response: ApiResponse<T>, message: string): T {
  const data = getResponseData(response, null)
  if (!data) throw new Error(message)
  return data
}

export const eventService = new EventService()

function toCameraEventDto(event: Event): CameraEventListDto['content'][number] {
  const occurredAt = event.timestamp instanceof Date ? event.timestamp : parseAlarmTimestamp(event.timestamp)
  return {
    eventId: event.id,
    cameraId: event.cameraId,
    modelProcessId: event.modelProcessId,
    videoSourceId: event.videoSourceId,
    eventType: event.type,
    alarmName: event.alarmName,
    severity: event.severity === 'critical' ? 'critical' : event.severity === 'high' ? 'warning' : 'info',
    title: event.alarmName || event.description,
    occurredAt: occurredAt.toISOString(),
    endedAt: null,
    status: event.acknowledged ? 'acknowledged' : 'active',
    metadata: event.metadata ?? {},
    clipBeforeSeconds: normalizeAlarmClipSeconds(event.clipBeforeSeconds),
    clipAfterSeconds: normalizeAlarmClipSeconds(event.clipAfterSeconds),
  }
}

function normalizeEvent(event: Event): Event {
  return {
    ...event,
    timestamp: event.timestamp instanceof Date ? event.timestamp : parseAlarmTimestamp(event.timestamp),
  }
}

function normalizeEventPage(page: PaginatedResponse<Event> | null): PaginatedResponse<Event> | null {
  if (!page) return null
  return {
    ...page,
    content: page.content.map(normalizeEvent),
  }
}

function toActiveAlertDto(event: Event): ActiveAlertDto {
  return {
    alertId: event.id,
    cameraId: event.cameraId,
    severity: event.severity === 'critical' ? 'critical' : 'warning',
    message: event.description,
    location: event.location ?? '',
    startedAt: event.timestamp.toISOString(),
    status: 'active',
    relatedEventId: event.id,
    metadata: event.metadata ?? {},
  }
}
