import { useTranslation } from 'react-i18next'
import type { CameraEventDto } from '@/types/cameraFocus'

interface RecordingEventListProps {
  events: CameraEventDto[]
  selectedEventId: number | null
  onSelectEvent: (eventId: number) => void
  emptyMessage?: string
  ariaLabel?: string
}

export function RecordingEventList({ events, selectedEventId, onSelectEvent, emptyMessage, ariaLabel }: RecordingEventListProps) {
  const { t } = useTranslation()
  if (events.length === 0) return <p className="focus-recording-message border-t px-4 py-3 text-xs">{emptyMessage ?? t('cameraFocus.metadataPanel.alarmEmpty')}</p>

  return (
    <div className="focus-recording-panel overflow-auto border-t px-4 py-3" aria-label={ariaLabel ?? t('cameraFocus.metadataPanel.alarmsAriaLabel')}>
      <table className="w-full min-w-[360px] border-separate border-spacing-0 text-left text-xs">
        <thead><tr><th className="border-b border-r px-2 py-2 font-semibold">알람 발생 시간</th><th className="border-b px-2 py-2 font-semibold">알람명</th></tr></thead>
        <tbody>
          {events.map((event) => {
            const selected = selectedEventId === event.eventId
            const alarmName = event.alarmName ?? event.title
            return <tr key={event.eventId} role="button" tabIndex={0} aria-pressed={selected} aria-label={`${alarmName} ${event.occurredAt}`} onClick={() => onSelectEvent(event.eventId)} onKeyDown={(keyboardEvent) => { if (keyboardEvent.key === 'Enter' || keyboardEvent.key === ' ') { keyboardEvent.preventDefault(); onSelectEvent(event.eventId) } }} className={`cursor-pointer outline-none transition-colors ${selected ? 'bg-blue-100 shadow-[inset_4px_0_0_#2563eb] dark:bg-blue-950/50' : 'hover:bg-slate-50 dark:hover:bg-slate-700/60'} focus-visible:bg-blue-50 dark:focus-visible:bg-blue-950/40`}>
              <td className="whitespace-nowrap border-b border-r px-2 py-2">{formatEventTime(event.occurredAt)}</td><td className="max-w-[260px] truncate border-b px-2 py-2 font-semibold" title={alarmName}>{alarmName}</td>
            </tr>
          })}
        </tbody>
      </table>
    </div>
  )
}

function formatEventTime(value: string): string {
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('ko-KR', { hour12: false })
}
