import { PrimeReactProvider } from '@primereact/ui/config'
import { definePreset } from '@primeuix/themes'
import Aura from '@primeuix/themes/aura'
import type { ReactNode } from 'react'
import { PRIMEUI_LICENSE } from '../../config/env'

const BrandPreset = definePreset(Aura, {
  semantic: {
    primary: {
      50: '#e6f2f3',
      100: '#cce5e7',
      200: '#99cbcf',
      300: '#66b1b7',
      400: '#33989f',
      500: '#007f86',
      600: '#006970',
      700: '#005a5f',
      800: '#004549',
      900: '#003033',
      950: '#001c1e',
    },
  },
})

/**
 * PrimeReact 11 in styled mode with its Aura preset customized to match the app's brand palette.
 *
 * - cssLayer puts PrimeReact's styles in a "primereact" layer after Tailwind's theme and base
 *   layers, so Tailwind utilities (declared later) win without !important.
 * - preflight is off because Tailwind's preflight already resets the page.
 * - darkModeSelector is a class nothing sets yet, so the app stays light until dark mode is designed.
 * - The PrimeUI license key comes from VITE_PRIMEUI_LICENSE (.env.local, not committed).
 *   Without it PrimeReact may show its license notice.
 */
const THEME = {
  preset: BrandPreset,
  options: {
    darkModeSelector: '.app-dark',
    cssLayer: { name: 'primereact', order: 'theme, base, primereact' },
  },
}

export function PrimeProvider({ children }: { children: ReactNode }) {
  return (
    <PrimeReactProvider theme={THEME} license={PRIMEUI_LICENSE} preflight={false}>
      {children}
    </PrimeReactProvider>
  )
}
