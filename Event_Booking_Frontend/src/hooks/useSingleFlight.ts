import { useCallback, useRef, useState } from 'react'

/**
 * Wraps an async action so only one run can be in flight at a time.
 * Extra calls while it is running are ignored (double-clicks, repeated Enter).
 *
 * A ref is the source of truth because it updates synchronously; React state
 * would let a second event in before the re-render. `isPending` is for the UI.
 */
export function useSingleFlight<Args extends unknown[]>(action: (...args: Args) => Promise<void>) {
  const inFlight = useRef(false)
  const [isPending, setIsPending] = useState(false)

  const run = useCallback(
    async (...args: Args) => {
      if (inFlight.current) return
      inFlight.current = true
      setIsPending(true)
      try {
        await action(...args)
      } finally {
        inFlight.current = false
        setIsPending(false)
      }
    },
    [action],
  )

  return { run, isPending }
}
