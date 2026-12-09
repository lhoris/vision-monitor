import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, render, screen } from '@testing-library/react'
import { LiveStreamPlayer } from '../LiveStreamPlayer'
import type { Camera } from '@/types/camera'

const streamPlayerComponentMock = vi.hoisted(() => vi.fn(() => <div data-testid="stream-player-component" />))

vi.mock('../StreamPlayerComponent', () => ({
  StreamPlayerComponent: streamPlayerComponentMock,
}))

const camera: Camera = {
  id: 1,
  name: 'Camera 1',
  location: 'Line A-1',
  zone: 'Zone 1',
  streamUrl: 'http://220.81.187.50:1984/stream.html?src=video_high1',
  streamProtocol: 'webrtc',
  status: 'online',
}

describe('LiveStreamPlayer', () => {
  const setVisibilityState = (visibilityState: DocumentVisibilityState) => {
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      value: visibilityState,
    })
  }

  afterEach(() => {
    setVisibilityState('visible')
  })

  it('renders stream page urls through iframe adapter', () => {
    render(<LiveStreamPlayer camera={camera} className="w-full h-full" />)

    const iframe = screen.getByTitle('Camera 1 stream')
    expect(iframe).toBeInTheDocument()
    expect(iframe).toHaveAttribute('src', camera.streamUrl)
    expect(iframe).toHaveClass('w-full')
    expect(iframe).toHaveClass('h-full')
  })

  it('reports a loaded stream page as playing for the live status indicator', () => {
    const onStateChange = vi.fn()
    vi.useFakeTimers()

    try {
      render(<LiveStreamPlayer camera={camera} onStateChange={onStateChange} />)

      act(() => {
        screen.getByTitle('Camera 1 stream').dispatchEvent(new Event('load'))
      })
      expect(onStateChange).not.toHaveBeenCalled()

      act(() => {
        vi.advanceTimersByTime(2000)
      })

      expect(onStateChange).toHaveBeenCalledWith('playing')
    } finally {
      vi.useRealTimers()
    }
  })

  it('renders normal stream urls through StreamPlayerComponent', () => {
    render(
      <LiveStreamPlayer
        camera={{
          ...camera,
          streamUrl: 'http://example.com/stream.m3u8',
          streamProtocol: 'hls',
        }}
      />
    )

    expect(screen.getByTestId('stream-player-component')).toBeInTheDocument()
  })

  it('forwards autoplay and muted options to normal stream player', () => {
    render(
      <LiveStreamPlayer
        camera={{
          ...camera,
          streamUrl: 'http://example.com/stream.m3u8',
          streamProtocol: 'hls',
        }}
        autoplay
        muted
      />
    )

    expect(streamPlayerComponentMock).toHaveBeenLastCalledWith(
      expect.objectContaining({
        autoplay: true,
        muted: true,
      }),
      undefined
    )
  })

  it('keeps the iframe stream page mounted when page focus changes', () => {
    setVisibilityState('visible')
    render(<LiveStreamPlayer camera={camera} className="w-full h-full" />)

    const firstIframe = screen.getByTitle('Camera 1 stream')

    act(() => {
      setVisibilityState('hidden')
      document.dispatchEvent(new Event('visibilitychange'))
    })

    act(() => {
      setVisibilityState('visible')
      document.dispatchEvent(new Event('visibilitychange'))
    })

    expect(screen.getByTitle('Camera 1 stream')).toBe(firstIframe)
  })
})
