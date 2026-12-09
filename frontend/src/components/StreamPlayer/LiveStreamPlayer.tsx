import { useEffect, useRef } from 'react'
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

const STREAM_PAGE_PLAYING_FALLBACK_DELAY_MS = 2000

function StreamPageFrame({
  camera,
  className,
  onStateChange,
  onError,
}: {
  camera: Camera
  className: string
  onStateChange?: (state: PlayerState) => void
  onError?: (error: PlayerError) => void
}) {
  const playingTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)

  useEffect(() => () => {
    if (playingTimerRef.current) {
      clearTimeout(playingTimerRef.current)
    }
  }, [])

  const handleLoad = () => {
    if (playingTimerRef.current) {
      clearTimeout(playingTimerRef.current)
    }

    // iframe load only means that go2rtc's HTML document is ready. Its
    // internal WebRTC negotiation may still be showing "loading".
    playingTimerRef.current = setTimeout(() => {
      playingTimerRef.current = null
      onStateChange?.('playing')
    }, STREAM_PAGE_PLAYING_FALLBACK_DELAY_MS)
  }

  const handleError = () => {
    if (playingTimerRef.current) {
      clearTimeout(playingTimerRef.current)
      playingTimerRef.current = null
    }
    onError?.({
      type: 'NETWORK_ERROR',
      message: 'Failed to load go2rtc stream page',
    })
  }

  return (
    <iframe
      src={camera.streamUrl}
      title={`${camera.name} stream`}
      className={`border-0 ${className}`}
      allow="autoplay; fullscreen; encrypted-media; picture-in-picture"
      allowFullScreen
      onLoad={handleLoad}
      onError={handleError}
    />
  )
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
    return <StreamPageFrame camera={camera} className={className} onStateChange={onStateChange} onError={onError} />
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
