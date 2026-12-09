import { cameraService } from './cameraService'
import { eventService } from './eventService'
import { recordingService } from './recordingService'
import type { ApiResponse } from '@/types/api'
import type {
  ActiveAlertDto,
  CameraEventListDto,
  CameraFocusDto,
  EventDetailDto,
  LiveStreamDto,
  PlaybackSessionDto,
} from '@/types/cameraFocus'
import type { CameraEventsRange, CameraPlaybackRange } from '@/types/cameraFocus'

const fetchCameraFocus = (cameraId: number) => cameraService.getCameraFocus(cameraId)
const fetchLiveStream = (cameraId: number) => cameraService.getCameraLiveStream(cameraId)
const fetchPlaybackSession = (
  cameraId: number,
  range: CameraPlaybackRange,
  playbackBaseUrl?: string | null,
  playbackProtocol?: 'MP4' | 'HLS' | null
) => playbackBaseUrl == null && playbackProtocol == null
  ? recordingService.getCameraPlayback(cameraId, range)
  : recordingService.getCameraPlayback(cameraId, range, playbackBaseUrl, playbackProtocol)
const fetchCameraEventHistory = (cameraId: number, range: CameraEventsRange, modelProcessId?: number | null, videoSourceId?: number | null) => eventService.getCameraFocusEvents(cameraId, range, modelProcessId, videoSourceId)
const fetchActiveCameraAlerts = (cameraId: number) => eventService.getActiveCameraAlerts(cameraId)
const fetchEventDetail = (eventId: number) => eventService.getFocusEventDetail(eventId)

class FocusApiService {
  private validateCameraId(cameraId: number): void {
    if (!Number.isInteger(cameraId) || cameraId <= 0) throw new Error('A valid camera ID is required')
  }

  getCameraFocus(cameraId: number): Promise<ApiResponse<CameraFocusDto>> {
    this.validateCameraId(cameraId)
    return fetchCameraFocus(cameraId)
  }

  getCameraLiveStream(cameraId: number): Promise<ApiResponse<LiveStreamDto>> {
    this.validateCameraId(cameraId)
    return fetchLiveStream(cameraId)
  }

  getCameraPlayback(
    cameraId: number,
    range: CameraPlaybackRange,
    playbackBaseUrl?: string | null,
    playbackProtocol?: 'MP4' | 'HLS' | null
  ): Promise<ApiResponse<PlaybackSessionDto>> {
    this.validateCameraId(cameraId)
    return fetchPlaybackSession(cameraId, range, playbackBaseUrl, playbackProtocol)
  }

  getCameraEvents(
    cameraId: number,
    range: CameraEventsRange,
    modelProcessId?: number | null,
    videoSourceId?: number | null,
  ): Promise<ApiResponse<CameraEventListDto>> {
    this.validateCameraId(cameraId)
    return fetchCameraEventHistory(cameraId, range, modelProcessId, videoSourceId)
  }

  getActiveAlerts(cameraId: number): Promise<ApiResponse<ActiveAlertDto[]>> {
    this.validateCameraId(cameraId)
    return fetchActiveCameraAlerts(cameraId)
  }

  getEventDetail(eventId: number): Promise<ApiResponse<EventDetailDto>> {
    if (!Number.isInteger(eventId) || eventId <= 0) throw new Error('A valid event ID is required')
    return fetchEventDetail(eventId)
  }
}

export const focusApiService = new FocusApiService()
