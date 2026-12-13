/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Backend origin, e.g. http://localhost:5000. Empty means same origin. */
  readonly VITE_API_BASE_URL?: string
  /** PrimeUI license key for PrimeReact 11. Keep it in .env.local, never in git. */
  readonly VITE_PRIMEUI_LICENSE?: string
}

interface ImportMeta {
  readonly env: ImportMetaEnv
}
