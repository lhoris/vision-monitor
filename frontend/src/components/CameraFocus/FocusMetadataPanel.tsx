import { useEffect, useRef, useState } from 'react'
import { useTranslation } from 'react-i18next'
import type { CameraEventDto, CameraFocusDto, EventDetailDto } from '@/types/cameraFocus'
import type { CameraFocusMode } from '@/pages/cameraFocusRoute'
import { listMetadataQueries } from '@/services/metadataQueryService'
import { createDefaultMetadataProfile } from '@/config/metadataDefaults'
import { getMetadataProfile, saveMetadataProfile } from '@/services/metadataConfigurationService'
import type { MetadataLayoutProfile, MetadataQueryDefinition, MetadataSectionConfig } from '@/types/metadataConfig'
import { ConfirmDialog } from '@/components/Common'
import { MetadataSectionEditor } from './Metadata/MetadataSectionEditor'
import { MetadataSectionRenderer } from './Metadata/MetadataSectionRenderer'
import { RecordingEventList } from './RecordingEventList'

interface FocusMetadataPanelProps {
  mode?: CameraFocusMode
  camera: CameraFocusDto | null
  metadataSourceId?: number | null
  error?: string | null
  selectedEventDetail?: EventDetailDto | null
  selectedEventId?: number
  events?: CameraEventDto[]
  eventsError?: string | null
  onSelectEvent?: (eventId: number) => void
}

function currentUserId() {
  return localStorage.getItem('authUsername') || 'anonymous'
}

export function FocusMetadataPanel({ mode = 'live', camera, metadataSourceId, error, selectedEventDetail, selectedEventId, events = [], eventsError, onSelectEvent }: FocusMetadataPanelProps) {
  const { t } = useTranslation()
  const sourceId = String(metadataSourceId ?? camera?.cameraId ?? '1')
  const persistableSourceId = metadataSourceId ?? camera?.cameraId ?? null
  const userId = currentUserId()
  const [profile, setProfile] = useState<MetadataLayoutProfile>(() => createDefaultMetadataProfile(userId, sourceId))
  const [queries, setQueries] = useState<MetadataQueryDefinition[]>([])
  const [draggedSection, setDraggedSection] = useState<string | null>(null)
  const draggedSectionRef = useRef<string | null>(null)
  const profileChangedRef = useRef(false)
  const [editingSection, setEditingSection] = useState<MetadataSectionConfig | undefined>()
  const [isEditorOpen, setIsEditorOpen] = useState(false)
  const [pendingConfirmation, setPendingConfirmation] = useState<{ type: 'remove'; section: MetadataSectionConfig } | null>(null)
  const [isConfirming, setIsConfirming] = useState(false)
  const [saveError, setSaveError] = useState<string | null>(null)
  const [activeTab, setActiveTab] = useState<'metadata' | 'alarms'>(mode === 'recording' ? 'alarms' : 'metadata')

  useEffect(() => {
    setActiveTab(mode === 'recording' ? 'alarms' : 'metadata')
  }, [camera?.cameraId, mode])

  useEffect(() => {
    if (import.meta.env.DEV) {
      console.log('[AlarmHistory] grid render data', {
        cameraId: camera?.cameraId ?? null,
        mode,
        activeTab,
        eventsCount: events.length,
        eventsError: eventsError ?? null,
        selectedEventId: selectedEventId ?? null,
        eventTimes: events.map((event) => event.occurredAt),
      })
    }
  }, [activeTab, camera?.cameraId, events, eventsError, mode, selectedEventId])

  useEffect(() => {
    let disposed = false
    profileChangedRef.current = false
    void getMetadataProfile(userId, sourceId).then((nextProfile) => {
      if (!disposed && !profileChangedRef.current) setProfile(nextProfile)
    })
    void listMetadataQueries()
      .then((nextQueries) => {
        if (!disposed) setQueries(nextQueries)
      })
      .catch(() => {
        if (!disposed) setQueries([])
      })
    return () => { disposed = true }
  }, [sourceId, userId])

  async function persist(nextProfile: MetadataLayoutProfile) {
    setSaveError(null)
    if (persistableSourceId == null || persistableSourceId <= 0) {
      setSaveError(t('cameraFocus.metadataPanel.temporarySourceError'))
      return false
    }
    try {
      setProfile(await saveMetadataProfile(nextProfile))
      return true
    } catch {
      setProfile(nextProfile)
      setSaveError(t('cameraFocus.metadataPanel.saveError'))
      return false
    }
  }

  async function moveSection(targetId: string) {
    const draggedId = draggedSectionRef.current
    if (!profile || !draggedId || draggedId === targetId) return
    const nextSections = [...profile.sections]
    const fromIndex = nextSections.findIndex((section) => section.id === draggedId)
    const toIndex = nextSections.findIndex((section) => section.id === targetId)
    if (fromIndex < 0 || toIndex < 0) return
    const [moved] = nextSections.splice(fromIndex, 1)
    nextSections.splice(toIndex, 0, moved)
    setDraggedSection(null)
    draggedSectionRef.current = null
    const nextProfile = { ...profile, sections: nextSections }
    profileChangedRef.current = true
    setProfile(nextProfile)
    await persist(nextProfile)
  }

  async function saveSection(section: MetadataSectionConfig) {
    if (!profile) return
    const exists = profile.sections.some((item) => item.id === section.id)
    const sections = exists ? profile.sections.map((item) => item.id === section.id ? section : item) : [...profile.sections, { ...section, order: profile.sections.length }]
    profileChangedRef.current = true
    const saved = await persist({ ...profile, sections })
    if (!saved) return
    setIsEditorOpen(false)
    setEditingSection(undefined)
  }

  async function removeSection(sectionId: string) {
    if (!profile) return
    profileChangedRef.current = true
    await persist({ ...profile, sections: profile.sections.filter((section) => section.id !== sectionId) })
  }

  async function confirmPendingAction() {
    if (!pendingConfirmation) return
    setIsConfirming(true)
    try {
      await removeSection(pendingConfirmation.section.id)
      setPendingConfirmation(null)
    } catch {
      setSaveError(t('cameraFocus.metadataPanel.saveError'))
    } finally {
      setIsConfirming(false)
    }
  }

  const sections = profile?.sections.filter((section) => section.visible).sort((a, b) => a.order - b.order) ?? []

  return (
    <aside className="w-full border-l border-gray-200 bg-white p-4 text-sm dark:border-gray-700 dark:bg-gray-800 lg:w-[380px]" aria-label={t('cameraFocus.metadataPanel.ariaLabel')}>
      <div className="flex gap-1 rounded-md border border-slate-300 bg-slate-100 p-1 dark:border-slate-600 dark:bg-slate-900" role="tablist" aria-label={t('cameraFocus.metadataPanel.ariaLabel')}>
        <button type="button" role="tab" aria-selected={activeTab === 'metadata'} onClick={() => setActiveTab('metadata')} className={`flex-1 rounded px-3 py-2 text-xs font-semibold transition-colors ${activeTab === 'metadata' ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-700 dark:text-blue-200' : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'}`}>{t('cameraFocus.metadataPanel.tabs.metadata')}</button>
        <button type="button" role="tab" aria-selected={activeTab === 'alarms'} onClick={() => setActiveTab('alarms')} className={`flex-1 rounded px-3 py-2 text-xs font-semibold transition-colors ${activeTab === 'alarms' ? 'bg-white text-blue-700 shadow-sm dark:bg-slate-700 dark:text-blue-200' : 'text-slate-600 hover:bg-white/70 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'}`}>{t('cameraFocus.metadataPanel.tabs.alarms')}</button>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-end gap-2">
        {activeTab === 'metadata' ? <div className="flex items-center gap-2">
          <button type="button" onClick={() => { setEditingSection(undefined); setIsEditorOpen(true) }} className="border px-2 py-1 text-xs text-blue-700 dark:text-blue-300">{t('cameraFocus.metadataPanel.addSection')}</button>
        </div> : null}
      </div>
      <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">{t(activeTab === 'metadata' ? 'cameraFocus.metadataPanel.description' : 'cameraFocus.metadataPanel.alarmDescription')}</p>
      {saveError ? <p role="alert" className="mt-3 text-xs text-rose-600">{saveError}</p> : null}
      {error ? <p className="mt-3 text-xs text-rose-600">{error === 'FORBIDDEN' ? t('cameraFocus.metadataPanel.forbiddenError') : t('cameraFocus.metadataPanel.loadError')}</p> : null}
      {activeTab === 'alarms' ? (
        <div className="mt-4">
          {eventsError ? <p role="alert" className="focus-recording-message px-3 py-3 text-xs">{t('cameraFocus.metadataPanel.alarmLoadError')}</p> : <RecordingEventList events={events} selectedEventId={selectedEventId ?? null} onSelectEvent={(eventId) => onSelectEvent?.(eventId)} emptyMessage={t('cameraFocus.metadataPanel.alarmEmpty')} ariaLabel={t('cameraFocus.metadataPanel.alarmsAriaLabel')} />}
        </div>
      ) : <div className="mt-4 space-y-3">
        {!error && sections.map((section) => (
          <section key={section.id} draggable onDragStart={() => { draggedSectionRef.current = section.id; setDraggedSection(section.id) }} onDragOver={(event) => event.preventDefault()} onDrop={() => void moveSection(section.id)} onDragEnd={() => { draggedSectionRef.current = null; setDraggedSection(null) }} data-testid={`metadata-section-${section.id}`} className={`border border-gray-200 dark:border-gray-700 ${draggedSection === section.id ? 'opacity-50' : ''}`}>
            <div className="flex items-center justify-between gap-2 border-b border-gray-200 bg-gray-50 px-3 py-2 dark:border-gray-700 dark:bg-gray-900">
              <div className="flex min-w-0 cursor-grab items-center gap-2 font-semibold text-gray-700 active:cursor-grabbing dark:text-gray-100"><span aria-hidden="true" className="text-gray-400">⠿</span><h3 className="truncate">{section.title}</h3></div>
              <div className="flex shrink-0 gap-2 text-xs"><button type="button" onClick={() => { setEditingSection(section); setIsEditorOpen(true) }} className="text-blue-600 underline">{t('cameraFocus.metadataPanel.edit')}</button><button type="button" onClick={() => setPendingConfirmation({ type: 'remove', section })} className="text-rose-600 underline">{t('cameraFocus.metadataPanel.remove')}</button></div>
            </div>
            <div className="p-3"><MetadataSectionRenderer section={section} sourceId={sourceId} active={Boolean(camera)} onSelectEvent={onSelectEvent} /></div>
          </section>
        ))}
        {!error && !profile.sections.length ? <div className="border border-dashed border-slate-300 p-4 text-center text-xs text-slate-500">{t('cameraFocus.metadataPanel.empty')}</div> : null}
      </div>}
      {camera?.lastSeenAt === null ? <span className="sr-only">-</span> : null}
      {selectedEventDetail ? <p className="mt-3 text-xs text-slate-500">{t('cameraFocus.metadataPanel.selectedAlarm')}: {selectedEventDetail.title}</p> : null}
      {isEditorOpen ? <MetadataSectionEditor section={editingSection} queries={queries} onSave={(section) => void saveSection(section)} onClose={() => { setIsEditorOpen(false); setEditingSection(undefined) }} /> : null}
      <ConfirmDialog isOpen={Boolean(pendingConfirmation)} title={t('cameraFocus.metadataPanel.confirmTitle')} message={t('cameraFocus.metadataPanel.removeConfirm', { title: pendingConfirmation?.section.title ?? '' })} confirmLabel={t('common.confirm')} variant="danger" busy={isConfirming} onConfirm={confirmPendingAction} onCancel={() => { if (!isConfirming) setPendingConfirmation(null) }} />
    </aside>
  )
}
