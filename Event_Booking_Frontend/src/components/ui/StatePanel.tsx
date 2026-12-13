import type { ReactNode } from 'react'
import { Icon, type IconName } from './Icon'

interface StatePanelProps {
  icon: IconName
  title: string
  message: string
  action?: ReactNode
  tone?: 'neutral' | 'error'
}

/** Empty and error states: says what happened and what to do next (reference: States artboard). */
export function StatePanel({ icon, title, message, action, tone = 'neutral' }: StatePanelProps) {
  const isError = tone === 'error'
  return (
    <section
      role={isError ? 'alert' : undefined}
      className="flex flex-col items-center gap-2 rounded-xl border border-divider bg-surface-2 px-6 py-7 text-center"
    >
      <span
        aria-hidden="true"
        className={`flex size-11 items-center justify-center rounded-full border bg-surface ${isError ? 'border-error-border text-error' : 'border-line text-brand'}`}
      >
        <Icon name={icon} size={20} />
      </span>
      <h2 className="text-base font-bold">{title}</h2>
      <p className="text-sm text-ink-secondary">{message}</p>
      {action && <div className="mt-1.5">{action}</div>}
    </section>
  )
}

/** Skeleton that matches the event card layout. */
export function EventCardSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-divider" aria-hidden="true">
      <div className="aspect-video animate-pulse bg-skeleton motion-reduce:animate-none" />
      <div className="flex flex-col gap-2 px-4 pt-3.5 pb-4">
        <div className="h-2.5 w-[45%] rounded bg-skeleton" />
        <div className="h-3.5 w-[85%] rounded bg-skeleton" />
        <div className="h-2.5 w-[60%] rounded bg-skeleton" />
        <div className="flex justify-between pt-2">
          <div className="h-3.5 w-[30%] rounded bg-skeleton" />
          <div className="h-8 w-16 rounded-lg bg-skeleton" />
        </div>
      </div>
    </div>
  )
}

/** Card-shaped media fallback: the API has no images, so show the category icon on the media colour. */
export function MediaPlaceholder({ icon, className = '' }: { icon: IconName; className?: string }) {
  return (
    <div className={`flex items-center justify-center bg-media text-media-ink ${className}`} aria-hidden="true">
      <Icon name={icon} size={28} strokeWidth={1.5} />
    </div>
  )
}
