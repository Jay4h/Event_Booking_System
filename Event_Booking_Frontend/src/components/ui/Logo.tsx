import logoUrl from '../../assets/incubyte-events-logo.png'

interface LogoProps {
  className?: string
  /** Empty alt when a surrounding link already names the logo. */
  decorative?: boolean
}

/** The supplied incubyteEvents wordmark. */
export function Logo({ className = 'h-[30px] w-auto', decorative = false }: LogoProps) {
  return <img src={logoUrl} alt={decorative ? '' : 'incubyteEvents'} className={`block ${className}`} />
}
