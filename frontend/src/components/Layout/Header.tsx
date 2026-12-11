import { useState, useRef, useEffect } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { saveUserLanguage, type SupportedLanguage } from '@/i18n'
import { useAppDispatch, useAppSelector } from '@/store'
import {
  toggleSidebar,
  setSidebarOpen,
  setThemeMode,
} from '@/store/slices/uiSlice'
import type { ThemeMode } from '@/store/slices/uiSlice'
import { saveThemePreference } from '@/store/slices/layoutSlice'
import { logoutUser } from '@/store/slices/authSlice'
import { acknowledgePersistedAlarm, removeEvent } from '@/store/slices/eventSlice'
import { useAppBranding } from '@/hooks/useAppBranding'
import { AccountCenterModal } from './AccountCenterModal'
import type { AccountTab } from './AccountCenterModal'
import { getEventDescription, getEventSeverityLabel, getEventTypeLabel } from '@/utils/eventPresentation'
import { formatAlarmTimestamp } from '@/services/alarmService'
import { HelpButton, resolveOnboardingRoute, startGuidedOnboarding, stopGuidedOnboarding } from '@/components/Onboarding'
import { ConfirmDialog } from '@/components/Common'

const themeOptions: Array<{
  id: ThemeMode
  swatch: string
}> = [
  {
    id: 'theme1',
    swatch: 'bg-sky-500',
  },
  {
    id: 'theme2',
    swatch: 'bg-indigo-500',
  },
  {
    id: 'theme3',
    swatch: 'bg-cyan-500',
  },
]

const getThemeLabel = (theme: ThemeMode, language: string): string => {
  const themeNumber = theme.replace('theme', '')
  return language === 'ko' ? `테마 ${themeNumber}` : `Theme ${themeNumber}`
}

const getThemeDescription = (theme: ThemeMode, language: string): string => {
  const descriptions: Record<ThemeMode, { en: string; ko: string }> = {
    theme1: {
      en: 'Bright control room',
      ko: '밝은 관제실',
    },
    theme2: {
      en: 'Classic dark VMS',
      ko: '기본 다크 VMS',
    },
    theme3: {
      en: 'Cyan command center',
      ko: '사이언 관제 센터',
    },
  }

  return language === 'ko' ? descriptions[theme].ko : descriptions[theme].en
}

export function Header() {
  const dispatch = useAppDispatch()
  const navigate = useNavigate()
  const location = useLocation()
  const { i18n, t } = useTranslation()
  const branding = useAppBranding()
  const themeMode = useAppSelector((state) => state.ui.themeMode)
  const sidebarOpen = useAppSelector((state) => state.ui.sidebarOpen)
  const events = useAppSelector((state) => state.event.events)
  const user = useAppSelector((state) => state.auth.user)
  const [accountMenuOpen, setAccountMenuOpen] = useState(false)
  const [accountModalOpen, setAccountModalOpen] = useState(false)
  const [accountModalTab, setAccountModalTab] = useState<AccountTab>('profile')
  const [languageMenuOpen, setLanguageMenuOpen] = useState(false)
  const [themeMenuOpen, setThemeMenuOpen] = useState(false)
  const [alarmMenuOpen, setAlarmMenuOpen] = useState(false)
  const [dismissTarget, setDismissTarget] = useState<import('@/types').Event | null>(null)
  const [dismissBusy, setDismissBusy] = useState(false)
  const [onboardingNotice, setOnboardingNotice] = useState('')
  const languageMenuRef = useRef<HTMLDivElement>(null)
  const themeMenuRef = useRef<HTMLDivElement>(null)
  const accountMenuRef = useRef<HTMLDivElement>(null)
  const alarmMenuRef = useRef<HTMLDivElement>(null)
  const openAlarms = events.filter((event) => !event.acknowledged)
  const selectedTheme = themeOptions.find((theme) => theme.id === themeMode) ?? themeOptions[1]
  const selectedThemeLabel = getThemeLabel(selectedTheme.id, i18n.language)

  useEffect(() => {
    if (!onboardingNotice) return undefined
    const timeoutId = window.setTimeout(() => setOnboardingNotice(''), 2800)
    return () => window.clearTimeout(timeoutId)
  }, [onboardingNotice])

  useEffect(() => () => stopGuidedOnboarding(), [location.pathname])

  const handleThemeChange = (theme: ThemeMode) => {
    dispatch(setThemeMode(theme))
    dispatch(saveThemePreference(theme))
    setThemeMenuOpen(false)
  }

  const handleLogout = () => {
    setAccountMenuOpen(false)
    setAccountModalOpen(false)
    dispatch(logoutUser())
    navigate('/login')
  }

  const dismissAlarm = async (eventId: number) => {
    setDismissBusy(true)
    try {
      await dispatch(acknowledgePersistedAlarm(eventId)).unwrap()
    } catch {
      // Realtime-only alarms are not persisted and can still be dismissed locally.
    }
    dispatch(removeEvent(eventId))
    setDismissTarget(null)
    setDismissBusy(false)
  }

  const handleLanguageChange = async (lang: SupportedLanguage) => {
    await i18n.changeLanguage(lang)
    saveUserLanguage(user?.username, lang)
    setLanguageMenuOpen(false)
  }

  // Close menu when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (accountMenuRef.current && !accountMenuRef.current.contains(event.target as Node)) {
        setAccountMenuOpen(false)
      }
      if (languageMenuRef.current && !languageMenuRef.current.contains(event.target as Node)) {
        setLanguageMenuOpen(false)
      }
      if (themeMenuRef.current && !themeMenuRef.current.contains(event.target as Node)) {
        setThemeMenuOpen(false)
      }
      if (alarmMenuRef.current && !alarmMenuRef.current.contains(event.target as Node)) {
        setAlarmMenuOpen(false)
      }
    }

    if (accountMenuOpen || languageMenuOpen || themeMenuOpen || alarmMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside)
      return () => document.removeEventListener('mousedown', handleClickOutside)
    }
    return undefined
  }, [accountMenuOpen, alarmMenuOpen, languageMenuOpen, themeMenuOpen])

  const openAccountTab = (tab: AccountTab) => {
    setAccountMenuOpen(false)
    setAccountModalTab(tab)
    setAccountModalOpen(true)
  }

  const handleHelp = () => {
    const route = resolveOnboardingRoute(window.location.pathname)
    if (route === 'unsupported') {
      setOnboardingNotice(t('onboarding.unsupported'))
      return
    }
    if (!startGuidedOnboarding(route, t)) setOnboardingNotice(t('onboarding.unsupported'))
  }

  return (
    <>
    <header
      className="bg-gradient-to-r from-white to-gray-50 dark:from-gray-800 dark:to-gray-800/50 border-b border-gray-200 dark:border-gray-700 sticky top-0 z-40 shadow-sm"
      onClick={() => {
        if (sidebarOpen) dispatch(setSidebarOpen(false))
      }}
    >
      <div className="flex items-center justify-between h-14 px-6">
        {/* Left */}
        <div className="flex items-center gap-4">
          <button
            data-onboarding="page-navigation-button"
            onClick={(event) => {
              event.stopPropagation()
              dispatch(toggleSidebar())
            }}
            className="p-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            title="Toggle sidebar"
          >
            <svg
              className="w-6 h-6 text-gray-700 dark:text-gray-300"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 6h16M4 12h16M4 18h16"
              />
            </svg>
          </button>
          <button
            type="button"
            onClick={() => navigate('/live')}
            className="flex items-center gap-3 border-l border-gray-200 bg-transparent pl-5 text-left dark:border-gray-700"
            aria-label={t('header.title')}
            title={t('header.title')}
          >
            <div className="p-1.5 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-lg">
              <svg className="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
              </svg>
            </div>
            <div>
              <h1 className="text-xl font-medium custom-title-text pt-1.5">
                {branding.title}
              </h1>
              <p className="text-xs text-gray-500 dark:text-gray-500">{branding.subtitle}</p>
            </div>
          </button>
        </div>

        {/* Right */}
        <div className="flex items-center gap-2">
          {/* Theme Selector */}
          <div className="relative" ref={themeMenuRef}>
            <button
              onClick={() => setThemeMenuOpen(!themeMenuOpen)}
              className="flex items-center gap-2 px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors text-sm font-medium text-gray-700 dark:text-gray-300"
              title="Select theme"
            >
              <span className={`h-4 w-4 rounded-full ${selectedTheme.swatch}`} />
              <span className="hidden sm:inline">{selectedThemeLabel}</span>
              <svg
                className={`w-4 h-4 text-gray-500 transition-transform ${themeMenuOpen ? 'rotate-180' : ''}`}
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 9l-7 7-7-7" />
              </svg>
            </button>
            {themeMenuOpen && (
              <div className="absolute right-0 mt-2 w-56 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-1 z-50">
                {themeOptions.map((theme) => {
                  const label = getThemeLabel(theme.id, i18n.language)
                  const description = getThemeDescription(theme.id, i18n.language)

                  return (
                    <button
                      key={theme.id}
                      onClick={() => handleThemeChange(theme.id)}
                      className={`w-full text-left px-4 py-3 text-sm transition-colors flex items-center gap-3 ${
                        themeMode === theme.id
                          ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-semibold'
                          : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                      }`}
                    >
                      <span className={`h-4 w-4 rounded-full ${theme.swatch}`} />
                      <span>
                        <span className="block">{label}</span>
                        <span className="block text-xs font-normal text-gray-500 dark:text-gray-400">
                          {description}
                        </span>
                      </span>
                    </button>
                  )
                })}
              </div>
            )}
          </div>

          {/* Language Toggle */}
          <div className="relative" ref={languageMenuRef}>
            <button
              onClick={() => setLanguageMenuOpen(!languageMenuOpen)}
              className="flex items-center gap-2 px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors text-sm font-medium text-gray-700 dark:text-gray-300"
              title={t('header.language')}
            >
              <span className="text-lg">
                {i18n.language === 'ko' ? '🇰🇷' : '🇺🇸'}
              </span>
              <span className="hidden sm:inline">
                {i18n.language === 'ko' ? '한국어' : 'English'}
              </span>
            </button>
            {languageMenuOpen && (
              <div className="absolute right-0 mt-2 w-32 bg-white dark:bg-gray-800 rounded-lg shadow-lg border border-gray-200 dark:border-gray-700 py-1 z-50">
                <button
                  onClick={() => handleLanguageChange('en')}
                  className={`w-full text-left px-4 py-2 text-sm ${
                    i18n.language === 'en'
                      ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-semibold'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                  } transition-colors flex items-center gap-2`}
                >
                  <span>🇺🇸</span>
                  <span>English</span>
                </button>
                <button
                  onClick={() => handleLanguageChange('ko')}
                  className={`w-full text-left px-4 py-2 text-sm ${
                    i18n.language === 'ko'
                      ? 'bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 font-semibold'
                      : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700'
                  } transition-colors flex items-center gap-2`}
                >
                  <span>🇰🇷</span>
                  <span>한국어</span>
                </button>
              </div>
            )}
          </div>

          {/* Notifications */}
          <div className="relative" ref={alarmMenuRef}>
            <button
              type="button"
              data-onboarding="live-alarm"
              onClick={() => setAlarmMenuOpen((open) => !open)}
              className="relative rounded-lg p-2 transition-colors hover:bg-gray-100 dark:hover:bg-gray-700"
              title={t('events.notificationButton', { count: openAlarms.length })}
              aria-label={t('events.notificationButton', { count: openAlarms.length })}
              aria-expanded={alarmMenuOpen}
              aria-haspopup="dialog"
            >
              <svg
                className="w-5 h-5 text-gray-700 dark:text-gray-300"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9"
                />
              </svg>
              {openAlarms.length > 0 && (
                <span className="absolute -right-0.5 -top-0.5 min-w-4 rounded-full bg-rose-600 px-1 text-center text-[10px] font-bold leading-4 text-white">
                  {openAlarms.length > 99 ? '99+' : openAlarms.length}
                </span>
              )}
            </button>
            {alarmMenuOpen && (
              <section
                role="dialog"
                aria-label={t('events.notificationsTitle')}
                className="absolute right-0 z-50 mt-2 w-[min(36rem,calc(100vw-1.5rem))] overflow-hidden rounded-md border border-gray-200 bg-white shadow-xl dark:border-gray-700 dark:bg-gray-900"
              >
                <div className="flex items-center justify-between border-b border-gray-200 px-4 py-3 dark:border-gray-700">
                  <h2 className="text-sm font-semibold text-gray-900 dark:text-white">{t('events.notificationsTitle')}</h2>
                  <span className="text-xs tabular-nums text-gray-500 dark:text-gray-400">{openAlarms.length}</span>
                </div>
                {openAlarms.length ? (
                  <ul className="max-h-[min(36rem,calc(100vh-12rem))] divide-y divide-gray-100 overflow-y-auto dark:divide-gray-800">
                    {openAlarms.slice(0, 10).map((event) => (
                      <li key={event.id}>
                        <button
                          type="button"
                          onClick={() => {
                            setAlarmMenuOpen(false)
                            navigate(event.type === 'USER_SIGNUP_REQUEST' ? '/admin/users?accountStatus=pending' : '/events')
                          }}
                          className="block w-full px-5 py-4 text-left hover:bg-gray-50 focus:bg-gray-50 focus:outline-none dark:hover:bg-gray-800 dark:focus:bg-gray-800"
                        >
                          <span className="flex items-center justify-between gap-3">
                            <span className="min-w-0 flex-1 break-words text-sm font-semibold text-gray-900 dark:text-white">{getEventTypeLabel(event.type, t)}</span>
                            <span className="flex shrink-0 items-center gap-2">
                              <span className={`text-[10px] font-bold uppercase ${event.severity === 'critical' ? 'text-rose-600 dark:text-rose-400' : event.severity === 'high' ? 'text-orange-600 dark:text-orange-400' : 'text-amber-600 dark:text-amber-400'}`}>
                                {getEventSeverityLabel(event.severity, t)}
                              </span>
                              <span
                                role="button"
                                tabIndex={0}
                                aria-label={t('events.dismissAlarm')}
                                title={t('events.dismissAlarm')}
                                onClick={(clickEvent) => { clickEvent.stopPropagation(); setDismissTarget(event) }}
                                onKeyDown={(keyEvent) => {
                                  if (keyEvent.key === 'Enter' || keyEvent.key === ' ') {
                                    keyEvent.preventDefault()
                                    keyEvent.stopPropagation()
                                    setDismissTarget(event)
                                  }
                                }}
                                className="inline-flex h-5 w-5 items-center justify-center rounded text-gray-400 transition-colors hover:bg-gray-200 hover:text-gray-700 dark:hover:bg-gray-700 dark:hover:text-gray-200"
                              >
                                <span aria-hidden="true">×</span>
                              </span>
                            </span>
                          </span>
                          <span className="mt-1 block text-[11px] text-gray-500 dark:text-gray-400">{formatAlarmTimestamp(event.timestamp)}</span>
                          <span className="mt-1 block line-clamp-4 whitespace-pre-line text-xs leading-5 text-gray-600 dark:text-gray-300">
                            {getEventDescription(event, i18n.resolvedLanguage ?? i18n.language, t)}
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="px-4 py-8 text-center text-sm text-gray-500 dark:text-gray-400">{t('events.noUnacknowledged')}</p>
                )}
                <button
                  type="button"
                  onClick={() => { setAlarmMenuOpen(false); navigate('/events') }}
                  className="w-full border-t border-gray-200 px-4 py-2.5 text-left text-sm font-semibold text-blue-700 hover:bg-gray-50 dark:border-gray-700 dark:text-blue-300 dark:hover:bg-gray-800"
                >
                  {t('events.viewAlarmList')}
                </button>
              </section>
            )}
          </div>

          <HelpButton onClick={handleHelp} />

          {/* Separator */}
          <div className="h-6 w-px bg-gray-200 dark:bg-gray-700 mx-2"></div>

          {/* Profile Menu */}
          <div className="relative" ref={accountMenuRef}>
            <button
              onClick={() => setAccountMenuOpen((open) => !open)}
              className="flex items-center gap-2 px-3 py-2 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              aria-label={t('account.open')}
              aria-expanded={accountMenuOpen}
              aria-haspopup="menu"
              title={`${user?.username || 'User'}`}
            >
              <div className="w-7 h-7 bg-gradient-to-br from-blue-500 to-indigo-600 rounded-full flex items-center justify-center shadow-sm">
                <span className="text-white text-xs font-semibold">
                  {user?.username.charAt(0).toUpperCase() || 'U'}
                </span>
              </div>
              <span className="text-sm font-medium text-gray-700 dark:text-gray-300 hidden sm:inline">
                {user?.username}
              </span>
              <svg className={`h-4 w-4 text-gray-500 transition-transform ${accountMenuOpen ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24" aria-hidden="true">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="m6 9 6 6 6-6" />
              </svg>
            </button>

            {accountMenuOpen && (
              <div role="menu" className="absolute right-0 mt-2 w-56 bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 py-1 z-50 animate-in fade-in-0 zoom-in-95 origin-top-right">
                {/* Profile Header */}
                <div className="px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                  <p className="text-sm font-semibold text-gray-900 dark:text-white">
                    {user?.username}
                  </p>
                  <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                    User ID: {user?.id}
                  </p>
                </div>

                {/* Menu Items */}
                <div className="py-2">
                  <button
                    role="menuitem"
                    onClick={() => openAccountTab('profile')}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex items-center gap-3"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>{t('account.menu.profile')}</span>
                  </button>

                  <button
                    role="menuitem"
                    onClick={() => {
                      openAccountTab('settings')
                    }}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex items-center gap-3"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z" />
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
                    </svg>
                    <span>{t('navigation.settings')}</span>
                  </button>

                  <button
                    role="menuitem"
                    onClick={() => openAccountTab('help')}
                    className="w-full px-4 py-2 text-left text-sm text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 transition-colors flex items-center gap-3"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M8.228 9c.549-1.165 2.03-2 3.772-2 2.21 0 4 1.343 4 3 0 1.4-1.278 2.575-3.006 2.907-.542.104-.994.54-.994 1.093m0 3h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                    </svg>
                    <span>{t('account.menu.help')}</span>
                  </button>
                </div>

                {/* Separator */}
                <div className="border-t border-gray-200 dark:border-gray-700 py-2">
                  <button
                    role="menuitem"
                    onClick={handleLogout}
                    className="w-full px-4 py-2 text-left text-sm text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors flex items-center gap-3"
                  >
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                    </svg>
                    <span>Logout</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
    <AccountCenterModal isOpen={accountModalOpen} initialTab={accountModalTab} onClose={() => setAccountModalOpen(false)} onLogout={handleLogout} />
    <ConfirmDialog
      isOpen={Boolean(dismissTarget)}
      title={t('events.dismissAlarmTitle')}
      message={t('events.dismissAlarmMessage', { description: dismissTarget ? getEventDescription(dismissTarget, i18n.resolvedLanguage ?? i18n.language, t) : '' })}
      confirmLabel={t('events.acknowledge')}
      cancelLabel={t('common.cancel')}
      busy={dismissBusy}
      onCancel={() => { if (!dismissBusy) setDismissTarget(null) }}
      onConfirm={() => dismissTarget ? dismissAlarm(dismissTarget.id) : undefined}
    />
    {onboardingNotice ? <div role="status" className="animate-toast-in-out fixed right-6 top-20 z-[90] rounded-md border border-blue-200 bg-blue-50 px-4 py-3 text-sm text-blue-800 shadow-lg dark:border-blue-800 dark:bg-blue-950/90 dark:text-blue-200">{onboardingNotice}</div> : null}
    </>
  )
}
