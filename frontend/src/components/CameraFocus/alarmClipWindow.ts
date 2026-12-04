export const MAX_ALARM_CLIP_SECONDS = 10_800

export interface AlarmClipWindow {
  beforeSeconds: number
  afterSeconds: number
}

export interface AlarmPlaybackRange extends AlarmClipWindow {
  from: string
  to: string
  seekAt: string
}

export function normalizeAlarmClipSeconds(value: number | null | undefined): number {
  return Number.isInteger(value)
    ? Math.max(0, Math.min(value as number, MAX_ALARM_CLIP_SECONDS))
    : 0
}

export function createAlarmPlaybackRange(
  occurredAt: string | Date,
  beforeSeconds: number | null | undefined,
  afterSeconds: number | null | undefined,
): AlarmPlaybackRange | null {
  const center = occurredAt instanceof Date ? occurredAt : new Date(occurredAt)
  if (!Number.isFinite(center.getTime())) return null

  const normalizedBefore = normalizeAlarmClipSeconds(beforeSeconds)
  const normalizedAfter = normalizeAlarmClipSeconds(afterSeconds)
  if (normalizedBefore === 0 && normalizedAfter === 0) return null

  return {
    from: new Date(center.getTime() - normalizedBefore * 1000).toISOString(),
    to: new Date(center.getTime() + normalizedAfter * 1000).toISOString(),
    seekAt: center.toISOString(),
    beforeSeconds: normalizedBefore,
    afterSeconds: normalizedAfter,
  }
}
