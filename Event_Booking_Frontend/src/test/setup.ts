import '@testing-library/jest-dom/vitest'
import { cleanup } from '@testing-library/react'
import { defaultToaster } from '@primereact/headless/toaster'
import { afterEach } from 'vitest'

afterEach(() => {
  cleanup()
  // PrimeReact's toast store is a module-level singleton: empty it so toasts never leak between tests.
  for (const shown of defaultToaster.snapshot()) if (shown.id !== undefined) defaultToaster.remove(shown.id)
  localStorage.clear()
  window.history.replaceState(null, '', '/')
})

/*
 * jsdom has no layout, so HTMLElement.offsetParent is always null. PrimeReact's overlay positioning
 * treats that as "currently hidden" and leaves popups (calendar, menu) at display:none, which would
 * hide them from role queries. In a browser a rendered overlay has an offsetParent; mirror that.
 */
Object.defineProperty(HTMLElement.prototype, 'offsetParent', {
  configurable: true,
  get(this: HTMLElement) {
    return this.isConnected ? this.parentElement : null
  },
})

/* PrimeReact 11 overlays measure themselves with ResizeObserver, which jsdom lacks. Layout is not tested here. */
class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
globalThis.ResizeObserver ??= ResizeObserverStub as unknown as typeof ResizeObserver

/* jsdom lacks pointer capture, which PrimeReact's toast swipe-to-dismiss calls on pointer down. */
Element.prototype.setPointerCapture ??= () => {}
Element.prototype.releasePointerCapture ??= () => {}
Element.prototype.hasPointerCapture ??= () => false

/* PrimeReact's Carousel tracks visible slides with IntersectionObserver and scrolls with element.scrollTo. */
class IntersectionObserverStub {
  readonly root = null
  readonly rootMargin = ''
  readonly thresholds = []
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return []
  }
}
globalThis.IntersectionObserver ??= IntersectionObserverStub as unknown as typeof IntersectionObserver
Element.prototype.scrollTo ??= () => {}
