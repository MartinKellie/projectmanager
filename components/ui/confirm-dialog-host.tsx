'use client'

import { useEffect, useState } from 'react'
import { GlassPanel } from '@/components/layout/glass-panel'
import { Button } from '@/components/ui/button'
import {
  respondToConfirmDialog,
  subscribeConfirmDialog,
  type ConfirmDialogOptions,
} from '@/lib/events/confirm-dialog'

export function ConfirmDialogHost() {
  const [options, setOptions] = useState<ConfirmDialogOptions | null>(null)

  useEffect(() => {
    return subscribeConfirmDialog((pending) => {
      setOptions(pending?.options || null)
    })
  }, [])

  if (!options) return null

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center p-4">
      <button
        type="button"
        aria-label="Dismiss confirmation"
        className="absolute inset-0 bg-black/60"
        onClick={() => respondToConfirmDialog(false)}
      />
      <GlassPanel
        variant="solid"
        className="relative z-[81] w-full max-w-md p-5 space-y-4"
      >
        <div>
          <h3 className="text-base font-semibold">{options.title}</h3>
          <p className="mt-1 text-sm text-white/70">{options.message}</p>
        </div>
        <div className="flex justify-end gap-2">
          {options.hideCancel ? null : (
            <Button
              type="button"
              variant="outline"
              onClick={() => respondToConfirmDialog(false)}
            >
              {options.cancelLabel || 'Cancel'}
            </Button>
          )}
          <Button
            type="button"
            variant={options.danger ? 'outline' : 'default'}
            className={options.danger ? 'border-red-300/40 text-red-100 hover:bg-red-500/20' : ''}
            onClick={() => respondToConfirmDialog(true)}
          >
            {options.confirmLabel || 'Confirm'}
          </Button>
        </div>
      </GlassPanel>
    </div>
  )
}
