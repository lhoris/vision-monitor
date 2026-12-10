import { useTranslation } from 'react-i18next'
import type { CameraEventDto } from '@/types/cameraFocus'
import type { MetadataGridColumn } from '@/types/metadataConfig'
import { formatAlarmTimestamp } from '@/services/alarmService'

interface RecordingEventListProps {
  events: CameraEventDto[]
  selectedEventId: number | null
  onSelectEvent: (eventId: number) => void
  emptyMessage?: string
  ariaLabel?: string
  columns?: MetadataGridColumn[]
}

export function RecordingEventList({ events, selectedEventId, onSelectEvent, emptyMessage, ariaLabel, columns }: RecordingEventListProps) {
  const { t } = useTranslation()
  const displayColumns = columns?.length ? columns : [
    { field: 'occurredAt', label: '알람 발생 시간', format: 'datetime' as const },
    { field: 'alarmName', label: '알람명', format: 'text' as const },
  ]
  if (events.length === 0) return <p className="focus-recording-message border-t px-4 py-3 text-xs">{emptyMessage ?? t('cameraFocus.metadataPanel.alarmEmpty')}</p>

  return (
    <div className="focus-recording-panel h-full overflow-auto border-t px-4 py-3" aria-label={ariaLabel ?? t('cameraFocus.metadataPanel.alarmsAriaLabel')}>
      <table className="w-full min-w-[360px] border-separate border-spacing-0 text-left text-xs">
        <thead><tr>{displayColumns.map((column, index) => <th key={column.field} className={`border-b px-2 py-2 font-semibold ${index < displayColumns.length - 1 ? 'border-r' : ''}`}>{column.label ?? column.field}</th>)}</tr></thead>
        <tbody>
          {events.map((event) => {
            const selected = selectedEventId === event.eventId
            const alarmName = event.alarmName ?? event.title
            const formattedTime = formatAlarmTimestamp(event.occurredAt)
            return <tr key={event.eventId} role="button" tabIndex={0} aria-pressed={selected} aria-label={`${alarmName} ${event.occurredAt} ${event.severity}`} onClick={() => onSelectEvent(event.eventId)} onKeyDown={(keyboardEvent) => { if (keyboardEvent.key === 'Enter' || keyboardEvent.key === ' ') { keyboardEvent.preventDefault(); onSelectEvent(event.eventId) } }} className={`cursor-pointer outline-none transition-colors ${selected ? 'bg-blue-100 shadow-[inset_4px_0_0_#2563eb] dark:bg-blue-950/50' : 'hover:bg-slate-50 dark:hover:bg-slate-700/60'} focus-visible:bg-blue-50 dark:focus-visible:bg-blue-950/40`}>
              {displayColumns.map((column, index) => <td key={column.field} className={`border-b px-2 py-2 ${index < displayColumns.length - 1 ? 'border-r' : ''} ${column.field === 'alarmName' || column.field === 'title' ? 'max-w-[260px] truncate font-semibold' : 'whitespace-nowrap'}`} title={String(resolveEventField(event, column.field, alarmName))}>{formatEventField(event, column, alarmName, formattedTime)}</td>)}
            </tr>
          })}
        </tbody>
      </table>
    </div>
  )
}

function resolveEventField(event: CameraEventDto, field: string, alarmName: string): unknown {
  if (field === 'alarmName') return alarmName
  if (field === 'occurredAt') return event.occurredAt
  if (field in event) return event[field as keyof CameraEventDto]
  return event.metadata[field]
}

function formatEventField(event: CameraEventDto, column: MetadataGridColumn, alarmName: string, formattedTime: string): string {
  if (column.field === 'occurredAt') return formattedTime
  const value = resolveEventField(event, column.field, alarmName)
  if (value == null) return '-'
  if (column.format === 'datetime') return formatAlarmTimestamp(String(value))
  return String(value)
}
