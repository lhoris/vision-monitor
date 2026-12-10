import { apiClient } from './api'
import { getResponseData } from './serviceUtils'
import type { Event } from '@/types'

export function parseAlarmTimestamp(timestamp: Date | string): Date {
  if (timestamp instanceof Date) return timestamp
  const kstDateTime = /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.exec(timestamp)
  return new Date(kstDateTime ? `${kstDateTime[1]}T${kstDateTime[2]}+09:00` : timestamp)
}

/** Alarm timestamps are displayed as a fixed KST wall-clock value. */
export function formatAlarmTimestamp(timestamp: Date | string): string {
  if (typeof timestamp === 'string' && /^(\d{4}-\d{2}-\d{2}) (\d{2}:\d{2}:\d{2})$/.test(timestamp)) return timestamp
  const date = timestamp instanceof Date ? timestamp : parseAlarmTimestamp(timestamp)
  if (Number.isNaN(date.getTime())) return String(timestamp)
  const parts = new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(date)
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]))
  return `${values.year}-${values.month}-${values.day} ${values.hour}:${values.minute}:${values.second}`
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
