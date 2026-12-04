import type { ApiResponse } from '@/types/api'
import type { CameraPlaybackRange, PlaybackSessionDto } from '@/types/cameraFocus'

const MVP_RECORDING_USER = 'admin'
const MVP_RECORDING_PASSWORD = 'Pcctv114!'

export const MVP_RECORDING_RANGE = {
  from: '2026-11-17T07:29:31',
  to: '2026-11-17T07:30:01',
} as const

class RecordingService {
  async getCameraPlayback(
    cameraId: number,
    range: CameraPlaybackRange,
    playbackBaseUrl?: string | null,
    playbackProtocol: 'MP4' | 'HLS' | null = 'MP4'
  ): Promise<ApiResponse<PlaybackSessionDto>> {
    if (!Number.isSafeInteger(cameraId) || cameraId <= 0) {
      return {
        success: false,
        error: 'INVALID_CAMERA_ID',
        message: 'Camera id must be a positive integer.',
        timestamp: new Date().toISOString(),
      }
    }

    if (!isValidRange(range)) {
      return {
        success: false,
        error: 'INVALID_RANGE',
        message: '녹화 시작 시각은 종료 시각보다 빨라야 합니다.',
        timestamp: new Date().toISOString(),
      }
    }

    const requestedBaseUrl = playbackBaseUrl?.trim()
    if (!requestedBaseUrl) {
      return {
        success: false,
        error: 'PLAYBACK_BASE_URL_REQUIRED',
        message: '영상 관리에서 녹화 영상 기본 URL을 먼저 설정해야 합니다.',
        timestamp: new Date().toISOString(),
      }
    }

    const normalizedPlaybackProtocol = playbackProtocol === 'HLS' ? 'HLS' : 'MP4'
    let playbackUrl: URL
    try {
      playbackUrl = new URL(requestedBaseUrl)
    } catch {
      return {
        success: false,
        error: 'INVALID_PLAYBACK_BASE_URL',
        message: '녹화 영상 기본 URL 형식이 올바르지 않습니다.',
        timestamp: new Date().toISOString(),
      }
    }
    playbackUrl.searchParams.set('start', toRecordingTimestamp(range.from))
    playbackUrl.searchParams.set('end', toRecordingTimestamp(range.to))
    playbackUrl.searchParams.set('user', MVP_RECORDING_USER)
    playbackUrl.searchParams.set('password', MVP_RECORDING_PASSWORD)

    const data: PlaybackSessionDto = {
      cameraId,
      playbackUrl: playbackUrl.toString(),
      playbackProtocol: normalizedPlaybackProtocol.toLowerCase() as PlaybackSessionDto['playbackProtocol'],
      sessionId: `mvp-video6-${toRecordingTimestamp(range.from)}-${toRecordingTimestamp(range.to)}`,
      expiresAt: null,
      availableFrom: range.from,
      availableTo: range.to,
      seekable: true,
      preRollSeconds: 30,
      timelineSegments: [{ from: range.from, to: range.to, status: 'available', seekable: true }],
    }

    return { success: true, data, timestamp: new Date().toISOString() }
  }
}

export const recordingService = new RecordingService()

function isValidRange(range: CameraPlaybackRange): boolean {
  const from = new Date(range.from).getTime()
  const to = new Date(range.to).getTime()
  return Number.isFinite(from) && Number.isFinite(to) && to > from
}

function toRecordingTimestamp(value: string): string {
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}$/.test(value)) return value
  const date = new Date(value)
  if (!Number.isFinite(date.getTime())) return value.slice(0, 19)
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Seoul',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(date).reduce<Record<string, string>>((result, part) => {
    if (part.type !== 'literal') result[part.type] = part.value
    return result
  }, {})
  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}:${parts.second}`
}
