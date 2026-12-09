import type { Camera } from '@/types/camera'
import type { PlayerError, PlayerState, StreamProtocol } from '@/types/streamPlayer'
import { isStreamPageUrl } from '@/streaming/config'
import { StreamPlayerComponent } from './StreamPlayerComponent'

interface LiveStreamPlayerProps {
  camera: Camera
  className?: string
  autoplay?: boolean
  muted?: boolean
  onStateChange?: (state: PlayerState) => void
  onError?: (error: PlayerError) => void
}

export function LiveStreamPlayer({
  camera,
  className = '',
  autoplay = false,
  muted = false,
  onStateChange,
  onError,
}: LiveStreamPlayerProps) {
  if (isStreamPageUrl(camera.streamUrl)) {
    return (
      <iframe
        src={camera.streamUrl}
        title={`${camera.name} stream`}
        className={`border-0 ${className}`}
        allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
        allowFullScreen
        onLoad={() => onStateChange?.('playing')}
        onError={() => onError?.({
          type: 'NETWORK_ERROR',
          message: 'Failed to load go2rtc stream page',
        })}
      />
    )
  }

  return (
    <StreamPlayerComponent
      source={{
        url: camera.streamUrl,
        protocol: (camera.streamProtocol || 'unknown') as StreamProtocol,
      }}
      controls={true}
      autoplay={autoplay}
      muted={muted}
      className={className}
      onStateChange={onStateChange}
      onError={onError}
    />
  )
}

export default LiveStreamPlayer
