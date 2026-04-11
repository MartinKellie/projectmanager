'use client'

import { cn } from '@/lib/utils/cn'
import { type CSSProperties, type ReactNode } from 'react'

interface GlassPanelProps {
  children: ReactNode
  className?: string
  variant?: 'default' | 'strong' | 'solid'
  glow?: boolean
  style?: CSSProperties
  id?: string
}

export function GlassPanel({
  children,
  className,
  variant = 'default',
  glow = false,
  style,
  id,
}: GlassPanelProps) {
  return (
    <div
      id={id}
      className={cn(
        'rounded-lg p-4 shadow-depth transition-gpu',
        variant === 'solid'
          ? 'glass-solid'
          : variant === 'strong'
            ? 'glass-strong'
            : 'glass',
        glow && 'glow-hover',
        className
      )}
      style={style}
    >
      {children}
    </div>
  )
}
