import type { ReactNode } from 'react'

interface AuthLayoutProps {
  title: string
  subtitle: string
  children: ReactNode
}

/**
 * Split layout for login and signup: a brand panel beside the form on large screens,
 * collapsing to a compact header above the form on small screens.
 */
export function AuthLayout({ title, subtitle, children }: AuthLayoutProps) {
  return (
    <div className="flex min-h-screen flex-col lg:flex-row">
      <aside className="bg-brand-panel px-6 py-5 text-on-brand-panel lg:flex lg:w-2/5 lg:flex-col lg:justify-between lg:p-12">
        <p className="text-lg font-semibold tracking-tight">EventPass</p>
        <div className="hidden lg:block">
          <p className="text-3xl font-semibold leading-tight">Your seat is waiting</p>
          <p className="mt-3 max-w-sm text-on-brand-panel-muted">
            Book tickets for concerts, talks and meetups in a few taps.
          </p>
        </div>
      </aside>

      <main className="flex flex-1 items-center justify-center px-6 py-10 sm:py-16">
        <div className="w-full max-w-sm">
          <h1 className="text-2xl font-semibold text-ink">{title}</h1>
          <p className="mt-1 text-ink-muted">{subtitle}</p>
          <div className="mt-8">{children}</div>
        </div>
      </main>
    </div>
  )
}
