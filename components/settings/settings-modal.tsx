'use client'

import { useState } from 'react'
import { GlassPanel } from '@/components/layout/glass-panel'
import { Button } from '@/components/ui/button'
import { useSettings } from '@/contexts/settings-context'
import { useAuthContext } from '@/contexts/auth-context'
import { resetUserData } from '@/services/data-reset'
import { triggerAppDataRefresh } from '@/lib/events/data-refresh'
import { triggerAppToast } from '@/lib/events/toast'
import { openAlertDialog, openConfirmDialog } from '@/lib/events/confirm-dialog'
import { PomodoroSettings } from './pomodoro-settings'
import { X } from 'lucide-react'

interface SettingsModalProps {
  isOpen: boolean
  onClose: () => void
}

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const { settings, updateSetting } = useSettings()
  const { user } = useAuthContext()
  const [resetConfirmText, setResetConfirmText] = useState('')
  const [isResettingData, setIsResettingData] = useState(false)

  async function handleResetUserData() {
    if (!user) return
    if (resetConfirmText.trim() !== 'RESET') return
    const confirmed = await openConfirmDialog({
      title: 'Reset all data?',
      message:
        'This permanently deletes all your businesses, contacts, projects, actions, and planning history. Continue?',
      confirmLabel: 'Reset data',
      danger: true,
    })
    if (!confirmed) return

    setIsResettingData(true)
    const result = await resetUserData(user.uid)
    setIsResettingData(false)

    if (!result.success) {
      await openAlertDialog({
        title: 'Reset failed',
        message: result.error || 'Failed to reset your data',
      })
      return
    }

    setResetConfirmText('')
    triggerAppDataRefresh()
    triggerAppToast({ message: 'Your data has been reset' })
    onClose()
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Modal */}
      <GlassPanel
        variant="solid"
        className="relative z-10 w-full max-w-md p-6 space-y-6"
      >
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-xl font-semibold">Settings</h2>
          <Button
            variant="ghost"
            size="sm"
            onClick={onClose}
            className="h-8 w-8 p-0"
          >
            <X size={18} />
          </Button>
        </div>

        <div className="space-y-4">
          {/* Glimmer Toggle */}
          <div className="flex items-center justify-between p-4 rounded-lg bg-white/5 border border-white/10">
            <div className="flex-1">
              <h3 className="font-medium mb-1">Card Glimmer Effect</h3>
              <p className="text-sm text-white/60">
                Subtle glimmer animation on radar cards to draw attention
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer ml-4">
              <input
                type="checkbox"
                checked={settings.glimmerEnabled}
                onChange={(e) => updateSetting('glimmerEnabled', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-white/10 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-indigo-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-500"></div>
            </label>
          </div>

          {/* Random Color Toggle */}
          {settings.glimmerEnabled && (
            <div className="flex items-center justify-between p-4 rounded-lg bg-white/5 border border-white/10">
              <div className="flex-1">
                <h3 className="font-medium mb-1">Random Glimmer Colour</h3>
                <p className="text-sm text-white/60">
                  Each glimmer uses a random colour instead of white
                </p>
              </div>
              <label className="relative inline-flex items-center cursor-pointer ml-4">
                <input
                  type="checkbox"
                  checked={settings.glimmerRandomColor}
                  onChange={(e) => updateSetting('glimmerRandomColor', e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-11 h-6 bg-white/10 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-indigo-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-500"></div>
              </label>
            </div>
          )}

          <div className="flex items-center justify-between p-4 rounded-lg bg-white/5 border border-white/10">
            <div className="flex-1">
              <h3 className="font-medium mb-1">Toasts</h3>
              <p className="text-sm text-white/60">
                Show short success messages when data is saved
              </p>
            </div>
            <label className="relative inline-flex items-center cursor-pointer ml-4">
              <input
                type="checkbox"
                checked={settings.toastsEnabled}
                onChange={(e) => updateSetting('toastsEnabled', e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-11 h-6 bg-white/10 peer-focus:outline-none peer-focus:ring-2 peer-focus:ring-indigo-500 rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-indigo-500"></div>
            </label>
          </div>

          <div className="p-4 rounded-lg bg-white/5 border border-white/10">
            <div className="flex items-center justify-between gap-3">
              <div className="flex-1">
                <h3 className="font-medium mb-1">Carryover suppression threshold</h3>
                <p className="text-sm text-white/60">
                  Suppress a repeatedly ignored task after this many days
                </p>
              </div>
              <span className="text-sm text-white/70">{settings.carryoverSuppressAfter} days</span>
            </div>
            <input
              type="range"
              min={2}
              max={10}
              step={1}
              value={settings.carryoverSuppressAfter}
              onChange={(e) =>
                updateSetting('carryoverSuppressAfter', Number(e.target.value))
              }
              className="mt-3 w-full accent-indigo-400"
            />
          </div>

          <PomodoroSettings />

          <div className="rounded-lg border border-red-400/30 bg-red-500/10 p-4">
            <h3 className="font-medium text-red-100 mb-1">Danger zone</h3>
            <p className="text-sm text-red-100/75">
              Type <span className="font-semibold">RESET</span> to permanently clear all your app data.
            </p>
            <div className="mt-3 flex gap-2">
              <input
                type="text"
                value={resetConfirmText}
                onChange={(e) => setResetConfirmText(e.target.value)}
                placeholder="Type RESET"
                className="w-full rounded-md border border-red-300/25 bg-black/30 px-3 py-2 text-sm text-white focus:outline-none focus:ring-2 focus:ring-red-300/30"
              />
              <Button
                type="button"
                variant="outline"
                disabled={!user || isResettingData || resetConfirmText.trim() !== 'RESET'}
                onClick={() => void handleResetUserData()}
                className="border-red-300/30 text-red-100 hover:bg-red-500/20"
              >
                {isResettingData ? 'Resetting…' : 'Reset data'}
              </Button>
            </div>
          </div>
        </div>
      </GlassPanel>
    </div>
  )
}
