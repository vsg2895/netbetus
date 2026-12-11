import Link from 'next/link'

/**
 * Netbetus brand mark: a red tile carrying a narrow white "N" beside the
 * wordmark, set as ONE word in ONE colour and ONE weight.
 *
 * THAT IS A BRAND-SAFETY RULE, not a style preference. The mockup
 * (sites/netbetus-redesign.html, `.logo`) coloured the last two letters red,
 * which split the name in two and left the first six reading as a third
 * party's brand; a vendor flagged the domain for it. Nothing here may
 * emphasise part of the word —
 * no second span, no colour change, no weight change, no letter-spacing that
 * groups the first six letters.
 *
 * The tagline that hung underneath ("America's Casino Guide") is gone too: it
 * repeated what the page says in its own heading and added a second line of
 * type to every header and footer.
 *
 * The Link carries the accessible name; the tile is aria-hidden so it is not
 * announced before it.
 *
 * `onDark` is for the navy footer, where the wordmark turns white.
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
      aria-label="Netbetus home"
      className={`inline-flex min-h-11 shrink-0 items-center gap-2.5 rounded-lg focus:outline-none focus-visible:ring-2 focus-visible:ring-brand focus-visible:ring-offset-2 ${
        onDark ? 'focus-visible:ring-offset-navy' : 'focus-visible:ring-offset-paper'
      } ${className}`.trim()}
    >
      {/* NEUTRAL, not the brand red. The tile is the other half of the mark
          and a red plate re-stated the thing the wordmark was flagged for.
          It takes the page's own navy on light ground and inverts on the navy
          footer, where a navy tile would simply disappear. */}
      <span
        aria-hidden
        className={`cond-80 flex h-[38px] w-[38px] shrink-0 items-center justify-center rounded-lg font-display text-[21px] font-black ${
          onDark ? 'bg-white text-navy' : 'bg-navy text-white'
        }`}
      >
        N
      </span>

      <span className={`font-display text-[21px] font-black leading-none ${onDark ? 'text-white' : 'text-ink'}`}>
        Netbetus
      </span>
    </Link>
  )
}
