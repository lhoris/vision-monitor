import { describe, expect, it } from 'vitest'
import { createAlarmPlaybackRange, normalizeAlarmClipSeconds } from '../alarmClipWindow'

describe('alarmClipWindow', () => {
  it('calculates an inclusive Seoul playback window across a date boundary', () => {
    const range = createAlarmPlaybackRange('2026-12-04T00:00:05+09:00', 10, 20)

    expect(range).toMatchObject({
      from: '2026-12-03T14:59:55.000Z',
      to: '2026-12-03T15:00:25.000Z',
      seekAt: '2026-12-03T15:00:05.000Z',
      beforeSeconds: 10,
      afterSeconds: 20,
    })
  })

  it('uses zero as the fallback for missing or invalid values', () => {
    expect(normalizeAlarmClipSeconds(undefined)).toBe(0)
    expect(normalizeAlarmClipSeconds(-1)).toBe(0)
    expect(normalizeAlarmClipSeconds(10_801)).toBe(10_800)
    expect(createAlarmPlaybackRange('2026-12-04T08:00:00+09:00', 0, 0)).toBeNull()
  })
})
