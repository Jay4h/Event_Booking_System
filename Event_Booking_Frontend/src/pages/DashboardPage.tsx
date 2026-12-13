import { useAuth } from '../features/auth/useAuth'

/** Protected placeholder page. Only reachable through AuthGuard. */
export function DashboardPage() {
  const { session } = useAuth()

  return (
    <main className="mx-auto max-w-4xl px-6 py-10">
      <h1 className="text-2xl font-semibold">Dashboard</h1>
      {session && <p className="mt-2">Signed in as {session.user.name}</p>}
    </main>
  )
}
