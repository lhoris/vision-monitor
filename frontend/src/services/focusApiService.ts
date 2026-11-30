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

class FocusApiService {
  private validateCameraId(cameraId: number): void {
    if (!Number.isInteger(cameraId) || cameraId <= 0) throw new Error('A valid camera ID is required')
  }

  async getCameraFocus(cameraId: number): Promise<ApiResponse<CameraFocusDto>> {
    this.validateCameraId(cameraId)
    return cameraService.getCameraFocus(cameraId)
  }

  async getCameraLiveStream(cameraId: number): Promise<ApiResponse<LiveStreamDto>> {
    this.validateCameraId(cameraId)
    return cameraService.getCameraLiveStream(cameraId)
  }

  async getCameraPlayback(
    cameraId: number,
    range: CameraPlaybackRange,
    playbackBaseUrl?: string | null,
    playbackProtocol?: 'MP4' | 'HLS' | null
  ): Promise<ApiResponse<PlaybackSessionDto>> {
    this.validateCameraId(cameraId)
    return recordingService.getCameraPlayback(cameraId, range, playbackBaseUrl, playbackProtocol)
  }

  async getCameraEvents(
    cameraId: number,
    range: CameraEventsRange
  ): Promise<ApiResponse<CameraEventListDto>> {
    this.validateCameraId(cameraId)
    return eventService.getCameraFocusEvents(cameraId, range)
  }

  async getActiveAlerts(cameraId: number): Promise<ApiResponse<ActiveAlertDto[]>> {
    this.validateCameraId(cameraId)
    return eventService.getActiveCameraAlerts(cameraId)
  }

  async getEventDetail(eventId: number): Promise<ApiResponse<EventDetailDto>> {
    if (!Number.isInteger(eventId) || eventId <= 0) throw new Error('A valid event ID is required')
    return eventService.getFocusEventDetail(eventId)
  }
}

export const focusApiService = new FocusApiService()
