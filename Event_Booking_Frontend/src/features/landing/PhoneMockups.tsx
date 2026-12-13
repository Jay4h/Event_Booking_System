import bookingScreen from '../../assets/mockups/mobile-booking.jpg'
import searchScreen from '../../assets/mockups/mobile-search.jpg'

/*
 * The screens are real screenshots of the app at phone size (375 × 812 viewport): the Search events
 * page and an event's booking panel. Retake them when those pages change.
 */
const SCREENS = [
  { src: searchScreen, tilt: '-rotate-3' },
  { src: bookingScreen, tilt: 'hidden translate-y-6 rotate-3 sm:block' },
] as const

/** A phone outline in CSS around one screenshot. */
function Phone({ src, className }: { src: string; className: string }) {
  return (
    <div className={`w-[200px] shrink-0 rounded-[2.1rem] border-[7px] border-ink bg-ink shadow-dialog sm:w-[220px] ${className}`}>
      <div className="relative aspect-[375/812] overflow-hidden rounded-[1.65rem] bg-surface">
        {/* The notch overlaps the screenshot's status-bar area, as on a real phone. */}
        <div className="absolute top-1.5 left-1/2 z-10 h-4 w-16 -translate-x-1/2 rounded-full bg-ink" />
        <img src={src} alt="" loading="lazy" className="h-full w-full object-cover object-top" />
      </div>
    </div>
  )
}

/** Two phones showing the app's own mobile screens. Exposed to assistive technology as one described image. */
export function PhoneMockups() {
  return (
    <figure
      role="img"
      aria-label="The incubyteEvents app on a phone: the Search events page and booking tickets for an event"
      className="flex items-end justify-center gap-4 sm:gap-6"
    >
      {SCREENS.map(({ src, tilt }) => (
        <Phone key={src} src={src} className={tilt} />
      ))}
    </figure>
  )
}
