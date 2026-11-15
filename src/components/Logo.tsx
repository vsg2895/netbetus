import Link from 'next/link'

/**
 * NetBetUS brand mark, from sites/netbetus-redesign.html (`.logo`): a red tile
 * carrying a narrow white "N", the wordmark with "US" in red, and the
 * spaced-capital tagline beneath.
 *
 * The Link carries the accessible name; the tile is aria-hidden so it is not
 * announced before it.
 *
 * `onDark` is for the navy footer: the wordmark turns white, "US" takes the
 * lighter red and the tagline the footer's own muted tone.
 */
export default function Logo({
  className = '',
  onDark = false,
}: {
  className?: string
  onDark?: boolean
}) {
  return (
    <Link
      href="/"
      aria-label="NetBetUS home"
      className={`inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
        onDark ? 'focus-visible:ring-offset-navy' : 'focus-visible:ring-offset-paper'
      } ${className}`.trim()}
    >
      <span
        aria-hidden
        className="cond-80 flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg bg-brand font-display text-[21px] font-black text-white"
      >
        N
      </span>

      <span className="grid gap-1 leading-none">
        <span className={`font-display text-[21px] font-black ${onDark ? 'text-white' : 'text-ink'}`}>
          NetBet<span className={onDark ? 'text-brand-soft' : 'text-brand'}>US</span>
        </span>
        <span
          className={`cond-80 text-[10.5px] font-bold tracking-[0.14em] ${onDark ? 'text-night-muted' : 'text-muted'}`}
        >
          America&apos;s Casino Guide
        </span>
      </span>
    </Link>
  )
}
