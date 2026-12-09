/**
 * WebRTCPlayer - WebRTC 기반 저지연 스트림 플레이어
 * WHEP (WebRTC-HTTP Egress Protocol) 클라이언트 구현
 */

import type {
  PlayerStats,
  ReconnectConfig,
  WebRTCConfig,
} from '@/types/streamPlayer'
import { StreamPlayer } from './StreamPlayer'

/**
 * WHEP 클라이언트 구현
 */
class WHEPClient {
  private static readonly DEFAULT_ICE_GATHERING_TIMEOUT_MS = 300
  private peerConnection: RTCPeerConnection | null = null
  private whepUrl: string
  private iceServers: RTCIceServer[]
  private iceGatheringTimeoutMs: number
  private iceGatheringTimeout: ReturnType<typeof setTimeout> | null = null
  private iceGatheringStateChangeHandler: (() => void) | null = null

  constructor(
    whepUrl: string,
    iceServers: RTCIceServer[] = [],
    iceGatheringTimeoutMs = WHEPClient.DEFAULT_ICE_GATHERING_TIMEOUT_MS
  ) {
    this.whepUrl = whepUrl
    this.iceServers = iceServers
    this.iceGatheringTimeoutMs = Math.max(0, iceGatheringTimeoutMs)
  }

  /**
   * WHEP 세션 시작
   */
  async connect(
    onTrack?: (event: RTCTrackEvent) => void,
    onConnectionStateChange?: () => void
  ): Promise<RTCPeerConnection> {
    const iceServersConfig = this.iceServers.length > 0
      ? this.iceServers
      : [
          { urls: ['stun:stun.l.google.com:19302'] },
          { urls: ['stun:stun1.l.google.com:19302'] },
        ]

    this.peerConnection = new RTCPeerConnection({
      iceServers: iceServersConfig,
    })

    if (onTrack) {
      this.peerConnection.addEventListener('track', onTrack)
    }

    if (onConnectionStateChange) {
      this.peerConnection.addEventListener('connectionstatechange', onConnectionStateChange)
    }

    // ICE 후보자 수집
    const iceCandidates: RTCIceCandidate[] = []
    this.peerConnection.addEventListener('icecandidate', (event) => {
      if (event.candidate) {
        iceCandidates.push(event.candidate)
      }
    })

    // Offer 생성
    const offer = await this.peerConnection.createOffer({
      offerToReceiveAudio: true,
      offerToReceiveVideo: true,
    })

    await this.peerConnection.setLocalDescription(offer)

    // 모든 ICE 후보자 수집 대기
    await this.waitForIceCandidates()

    // WHEP POST 요청으로 Answer 획득
    const response = await fetch(this.whepUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/sdp',
      },
      body: this.peerConnection.localDescription!.sdp,
    })

    if (!response.ok) {
      throw new Error(`WHEP error: ${response.statusText}`)
    }

    const answerSdp = await response.text()

    const answer = new RTCSessionDescription({
      type: 'answer',
      sdp: answerSdp,
    })

    await this.peerConnection.setRemoteDescription(answer)

    return this.peerConnection
  }

  /**
   * ICE 후보자 수집 대기
   */
  private waitForIceCandidates(): Promise<void> {
    return new Promise((resolve) => {
      const cleanup = () => {
        if (this.iceGatheringTimeout) {
          clearTimeout(this.iceGatheringTimeout)
          this.iceGatheringTimeout = null
        }
        if (this.peerConnection && this.iceGatheringStateChangeHandler) {
          this.peerConnection.removeEventListener(
            'icegatheringstatechange',
            this.iceGatheringStateChangeHandler
          )
        }
        this.iceGatheringStateChangeHandler = null
      }

      this.iceGatheringStateChangeHandler = () => {
        if (this.peerConnection?.iceGatheringState === 'complete') {
          cleanup()
          resolve()
        }
      }

      if (this.peerConnection?.iceGatheringState === 'complete') {
        cleanup()
        resolve()
        return
      }

      this.iceGatheringTimeout = setTimeout(() => {
        cleanup()
        resolve()
      }, this.iceGatheringTimeoutMs)

      this.peerConnection?.addEventListener(
        'icegatheringstatechange',
        this.iceGatheringStateChangeHandler
      )
    })
  }

  /**
   * 연결 종료
   */
  async disconnect(): Promise<void> {
    if (this.peerConnection) {
      if (this.iceGatheringStateChangeHandler) {
        this.peerConnection.removeEventListener(
          'icegatheringstatechange',
          this.iceGatheringStateChangeHandler
        )
      }
      this.peerConnection.close()
      this.peerConnection = null
    }

    if (this.iceGatheringTimeout) {
      clearTimeout(this.iceGatheringTimeout)
      this.iceGatheringTimeout = null
    }
    this.iceGatheringStateChangeHandler = null
  }
}

/**
 * WebRTC 플레이어 구현 클래스
 */
export class WebRTCPlayer extends StreamPlayer {
  private static readonly HEALTH_CHECK_INTERVAL_MS = 5000
  private static readonly STALLED_AFTER_MS = 15000
  private static readonly HEALTHY_SAMPLES_REQUIRED = 2
  private videoElement: HTMLVideoElement | null = null
  private peerConnection: RTCPeerConnection | null = null
  private whepClient: WHEPClient | null = null
  private webrtcConfig: WebRTCConfig
  private healthTimer: ReturnType<typeof setInterval> | null = null
  private videoTrack: MediaStreamTrack | null = null
  private lastHealthyAt = 0
  private lastFramesDecoded = 0
  private lastBytesReceived = 0
  private healthySamples = 0
  private healthCheckInFlight = false
  private reconnectRequired = false
  private readonly handleVideoPlay = () => this.setState('playing')
  private readonly handleVideoPause = () => this.setState('paused')
  private readonly handleVideoTimeUpdate = () => {
    if (!this.videoElement) return
    this.emit('timeupdate', {
      currentTime: this.videoElement.currentTime,
      duration: this.videoElement.duration,
    })
  }
  private readonly handleVideoError = (event: Event) => {
    const mediaError = (event.target as HTMLMediaElement).error
    if (mediaError) {
      this.handleError({
        type: 'NETWORK_ERROR',
        message: `Media error: ${mediaError.message}`,
        code: mediaError.code,
      })
    }
  }
  private readonly handleVideoTrackEnded = () => {
    this.reconnectRequired = true
    this.handleError({
      type: 'NETWORK_ERROR',
      message: 'WebRTC video track ended',
    })
  }
  private readonly handlePeerTrack = (event: RTCTrackEvent) => {
    if (event.track.kind === 'video') {
      if (this.videoTrack && this.videoTrack !== event.track) {
        this.videoTrack.removeEventListener('ended', this.handleVideoTrackEnded)
      }
      this.videoTrack = event.track
      this.videoTrack.addEventListener('ended', this.handleVideoTrackEnded)
    }
    if (this.videoElement && event.streams.length > 0) {
      this.videoElement.srcObject = event.streams[0]
    }
  }
  private readonly handlePeerConnectionStateChange = () => {
    switch (this.peerConnection?.connectionState) {
      case 'connected':
        break
      case 'disconnected':
        this.reconnectRequired = true
        this.handleError({
          type: 'NETWORK_ERROR',
          message: 'WebRTC connection disconnected',
        })
        break
      case 'failed':
        this.reconnectRequired = true
        this.handleError({
          type: 'NETWORK_ERROR',
          message: 'WebRTC connection failed',
        })
        break
      case 'closed':
        this.setState('idle')
        break
    }
  }
  private readonly handlePeerIceConnectionStateChange = () => {
    const state = this.peerConnection?.iceConnectionState
    if (state === 'disconnected' || state === 'failed') {
      this.reconnectRequired = true
      this.handleError({
        type: 'NETWORK_ERROR',
        message: `WebRTC ICE connection ${state}`,
      })
    }
  }

  constructor(
    videoElement: HTMLVideoElement,
    url: string,
    webrtcConfig?: WebRTCConfig,
    reconnectConfig?: ReconnectConfig
  ) {
    super(url, reconnectConfig)
    this.videoElement = videoElement
    this.webrtcConfig = webrtcConfig || {}
    this.setupVideoElement()
  }

  /**
   * 비디오 요소 설정
   */
  private setupVideoElement(): void {
    if (!this.videoElement) return

    this.videoElement.addEventListener('play', this.handleVideoPlay)
    this.videoElement.addEventListener('pause', this.handleVideoPause)
    this.videoElement.addEventListener('timeupdate', this.handleVideoTimeUpdate)
    this.videoElement.addEventListener('error', this.handleVideoError)
  }

  private teardownVideoElement(): void {
    if (!this.videoElement) return

    this.videoElement.removeEventListener('play', this.handleVideoPlay)
    this.videoElement.removeEventListener('pause', this.handleVideoPause)
    this.videoElement.removeEventListener('timeupdate', this.handleVideoTimeUpdate)
    this.videoElement.removeEventListener('error', this.handleVideoError)
  }

  /**
   * WebRTC 연결 설정
   */
  private async setupWebRTC(): Promise<void> {
    try {
      const whepUrl = this.webrtcConfig.whepUrl || this.url
      const client = new WHEPClient(
        whepUrl,
        this.webrtcConfig.iceServers,
        this.webrtcConfig.iceGatheringTimeoutMs
      )
      this.whepClient = client

      const peerConnection = await client.connect(
        this.handlePeerTrack,
        this.handlePeerConnectionStateChange
      )

      if (this.destroyed || this.whepClient !== client || !this.videoElement) {
        await client.disconnect()
        return
      }

      this.peerConnection = peerConnection
      this.peerConnection.addEventListener('iceconnectionstatechange', this.handlePeerIceConnectionStateChange)
      this.lastHealthyAt = Date.now()
      this.lastFramesDecoded = 0
      this.lastBytesReceived = 0
      this.healthySamples = 0
      this.startHealthMonitor()

      this.emit('loadend', {})
    } catch (error) {
      await this.resetConnection()
      throw error
    }
  }

  private async resetConnection(): Promise<void> {
    this.stopHealthMonitor()
    if (this.videoTrack) {
      this.videoTrack.removeEventListener('ended', this.handleVideoTrackEnded)
      this.videoTrack = null
    }
    const client = this.whepClient
    this.whepClient = null
    this.peerConnection = null

    if (client) {
      await client.disconnect()
    }
  }

  private startHealthMonitor(): void {
    this.stopHealthMonitor()
    this.healthTimer = setInterval(() => {
      void this.checkVideoHealth()
    }, WebRTCPlayer.HEALTH_CHECK_INTERVAL_MS)
  }

  private stopHealthMonitor(): void {
    if (this.healthTimer) {
      clearInterval(this.healthTimer)
      this.healthTimer = null
    }
    this.healthCheckInFlight = false
  }

  private async checkVideoHealth(): Promise<void> {
    if (this.healthCheckInFlight || this.destroyed || !this.peerConnection) return
    if (this.peerConnection.connectionState !== 'connected') return
    this.healthCheckInFlight = true
    try {
      const report = await this.peerConnection.getStats()
      let framesDecoded: number | null = null
      let bytesReceived: number | null = null
      report.forEach((stat) => {
        if (stat.type !== 'inbound-rtp' || (stat.kind !== 'video' && stat.mediaType !== 'video')) return
        framesDecoded = Number(stat.framesDecoded ?? 0)
        bytesReceived = Number(stat.bytesReceived ?? 0)
      })

      if (framesDecoded === null && bytesReceived === null) {
        if (Date.now() - this.lastHealthyAt >= WebRTCPlayer.STALLED_AFTER_MS) {
          this.reconnectRequired = true
          this.handleError({
            type: 'NETWORK_ERROR',
            message: 'WebRTC video statistics stalled',
          })
          this.lastHealthyAt = Date.now()
        }
        return
      }
      const progressed = (framesDecoded ?? 0) > this.lastFramesDecoded
        || (bytesReceived ?? 0) > this.lastBytesReceived
      if (progressed) {
        this.lastFramesDecoded = framesDecoded ?? this.lastFramesDecoded
        this.lastBytesReceived = bytesReceived ?? this.lastBytesReceived
        this.lastHealthyAt = Date.now()
        this.healthySamples += 1
        if (this.healthySamples >= WebRTCPlayer.HEALTHY_SAMPLES_REQUIRED) {
          this.cancelReconnect()
          this.emit('reconnected', {})
        }
        return
      }

      if (Date.now() - this.lastHealthyAt >= WebRTCPlayer.STALLED_AFTER_MS) {
        this.reconnectRequired = true
        this.handleError({
          type: 'NETWORK_ERROR',
          message: 'WebRTC video frames stalled',
        })
        this.lastHealthyAt = Date.now()
      }
    } catch (error) {
      console.warn('WebRTC health check failed:', error)
    } finally {
      this.healthCheckInFlight = false
    }
  }

  /**
   * 재생
   */
  async play(): Promise<void> {
    const videoElement = this.videoElement
    if (!videoElement) {
      throw new Error('Video element not initialized')
    }

    try {
      this.setState('loading')
      this.emit('loadstart', {})

      if (this.reconnectRequired || !this.peerConnection || ['failed', 'closed', 'disconnected'].includes(this.peerConnection.connectionState)) {
        await this.resetConnection()
        this.reconnectRequired = false
        await this.setupWebRTC()
      }

      if (this.destroyed || this.videoElement !== videoElement || !this.peerConnection) {
        return
      }

      await videoElement.play()
    } catch (error) {
      this.handleError({
        type: 'NETWORK_ERROR',
        message: 'Failed to play WebRTC stream',
        original: error as Error,
      })
      throw error
    }
  }

  /**
   * 일시정지
   */
  pause(): void {
    if (!this.videoElement) return
    this.videoElement.pause()
    this.setState('paused')
    this.emit('pause', {})
  }

  /**
   * 시간 이동 (WebRTC는 라이브 스트림이므로 제한됨)
   */
  seek(_time: number): void {
    // 라이브 스트림이므로 시간 이동 불가능
    console.warn('Seeking is not supported for WebRTC live streams')
  }

  /**
   * 볼륨 설정
   */
  setVolume(volume: number): void {
    if (!this.videoElement) return
    this.videoElement.volume = Math.max(0, Math.min(1, volume))
  }

  /**
   * 음소거 설정
   */
  setMuted(muted: boolean): void {
    if (!this.videoElement) return
    this.videoElement.muted = muted
  }

  /**
   * 재생 속도 설정 (라이브 스트림이므로 제한됨)
   */
  setPlaybackRate(_rate: number): void {
    // 라이브 스트림이므로 속도 조절 불가능
    console.warn('Playback rate adjustment is not supported for WebRTC live streams')
  }

  /**
   * 통계 정보
   */
  getStats(): PlayerStats {
    if (!this.videoElement || !this.peerConnection) {
      return {
        currentTime: 0,
        duration: 0,
        buffered: { start: 0, end: 0 },
        volume: 0,
        muted: false,
        playbackRate: 1,
      }
    }

    return {
      currentTime: this.videoElement.currentTime,
      duration: this.videoElement.duration || 0,
      buffered: { start: 0, end: 0 },
      volume: this.videoElement.volume,
      muted: this.videoElement.muted,
      playbackRate: 1,
    }
  }

  /**
   * WebRTC 통계 (고급)
   */
  async getWebRTCStats(): Promise<Record<string, any>> {
    if (!this.peerConnection) {
      return {}
    }

    const stats: Record<string, any> = {}
    const report = await this.peerConnection.getStats()

    report.forEach((stat) => {
      if (stat.type === 'inbound-rtp' && stat.kind === 'video') {
        stats.video = {
          bytesReceived: stat.bytesReceived,
          packetsReceived: stat.packetsReceived,
          packetsLost: stat.packetsLost,
          jitter: stat.jitter,
          frameWidth: stat.frameWidth,
          frameHeight: stat.frameHeight,
          framesDecoded: stat.framesDecoded,
          framesDropped: stat.framesDropped,
          frameRate: stat.framesPerSecond,
        }
      }
      if (stat.type === 'candidate-pair' && stat.state === 'succeeded') {
        stats.connection = {
          currentRoundTripTime: stat.currentRoundTripTime,
          availableOutgoingBitrate: stat.availableOutgoingBitrate,
          availableIncomingBitrate: stat.availableIncomingBitrate,
        }
      }
    })

    return stats
  }

  /**
   * 리소스 해제
   */
  async destroy(): Promise<void> {
    this.markDestroyed()
    this.stopHealthMonitor()

    if (this.videoElement) {
      this.teardownVideoElement()
      this.videoElement.srcObject = null
    }

    if (this.whepClient) {
      await this.whepClient.disconnect()
      this.whepClient = null
    } else if (this.peerConnection) {
      this.peerConnection.removeEventListener('track', this.handlePeerTrack)
      this.peerConnection.removeEventListener(
        'connectionstatechange',
        this.handlePeerConnectionStateChange
      )
      this.peerConnection.close()
      this.peerConnection = null
    }

    if (this.videoTrack) {
      this.videoTrack.removeEventListener('ended', this.handleVideoTrackEnded)
      this.videoTrack = null
    }

    this.peerConnection = null

    this.videoElement = null
    this.listeners.clear()
  }
}
