import { apiClient } from './api'
import { getResponseData } from './serviceUtils'
import type { Event } from '@/types'

export function parseAlarmTimestamp(timestamp: Date | string): Date {
  if (timestamp instanceof Date) return timestamp
  const kstDateTime = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(timestamp)
  return new Date(kstDateTime ? `${kstDateTime[1]}T${kstDateTime[2]}+09:00` : timestamp)
}

function normalizeAlarm(alarm: Event): Event {
  return {
    ...alarm,
    cameraId: alarm.cameraId == null ? 0 : Number(alarm.cameraId),
    modelProcessId: alarm.modelProcessId == null ? null : Number(alarm.modelProcessId),
    timestamp: parseAlarmTimestamp(alarm.timestamp),
  }
}

export const alarmService = {
  async getHistory(): Promise<Event[]> {
    const response = await apiClient.get<Event[]>('/alarms')
    return getResponseData(response, []).map(normalizeAlarm)
  },

  async getUnacknowledged(): Promise<Event[]> {
    const response = await apiClient.get<Event[]>('/alarms/unacknowledged')
    return getResponseData(response, []).map(normalizeAlarm)
  },

  async acknowledge(alarmId: number): Promise<Event> {
    const response = await apiClient.put<Event>(`/alarms/${alarmId}/acknowledge`)
    const alarm = getResponseData(response, null)
    if (!alarm) throw new Error('Acknowledged alarm was not returned')
    return normalizeAlarm(alarm)
  },

  async unacknowledge(alarmId: number): Promise<Event> {
    const response = await apiClient.put<Event>(`/alarms/${alarmId}/unacknowledge`)
    const alarm = getResponseData(response, null)
    if (!alarm) throw new Error('Unacknowledged alarm was not returned')
    return normalizeAlarm(alarm)
  },
}
