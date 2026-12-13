import type { ReactNode } from 'react'
import { Logo } from '../../../components/ui/Logo'

interface AuthLayoutProps {
  title: string
  subtitle: string
  children: ReactNode
  /** Line under the form, such as the link to the other auth page. */
  footer?: ReactNode
}

/** Centred 400px card with the logo (reference: Log in / Sign up). */
export function AuthLayout({ title, subtitle, children, footer }: AuthLayoutProps) {
  return (
    <main className="flex min-h-screen items-start justify-center bg-surface-2 px-4 py-10 sm:items-center sm:py-12">
      <div className="card flex w-full max-w-[400px] flex-col gap-4 p-6 sm:p-8">
        <Logo className="h-7 w-auto self-start" />
        <div className="mt-1 flex flex-col gap-0.5">
          <h1 className="text-2xl font-bold">{title}</h1>
          <p className="text-sm text-ink-secondary">{subtitle}</p>
        </div>
        {children}
        {footer && <p className="text-center text-sm text-ink-secondary">{footer}</p>}
      </div>
    </main>
  )
}
