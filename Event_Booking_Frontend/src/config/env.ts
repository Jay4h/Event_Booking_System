/** Backend origin without a trailing slash. Empty string means same origin. */
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? 'http://localhost:5000').replace(/\/+$/, '')

/** PrimeUI license key for PrimeReact 11 (set VITE_PRIMEUI_LICENSE in .env.local; never commit it). */
export const PRIMEUI_LICENSE = import.meta.env.VITE_PRIMEUI_LICENSE ?? ''
