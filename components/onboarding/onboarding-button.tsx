'use client'

import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Plus } from 'lucide-react'
import { OnboardingModal } from './onboarding-modal'

export function OnboardingButton() {
  const [isModalOpen, setIsModalOpen] = useState(false)

  const handleOpen = () => {
    setIsModalOpen(true)
  }

  const handleClose = () => {
    setIsModalOpen(false)
  }

  const handleBusinessCreate = () => {}

  const handleContactCreate = () => {}

  const handleProjectCreate = () => {}

  return (
    <>
      <div className="space-y-2">
        <Button
          onClick={handleOpen}
          className="w-full justify-start gap-2"
          variant="default"
        >
          <Plus size={18} />
          Add New
        </Button>
      </div>

      <OnboardingModal
        isOpen={isModalOpen}
        onClose={handleClose}
        onBusinessCreate={handleBusinessCreate}
        onContactCreate={handleContactCreate}
        onProjectCreate={handleProjectCreate}
        onProjectCreated={() => {
          handleClose()
        }}
      />
    </>
  )
}
