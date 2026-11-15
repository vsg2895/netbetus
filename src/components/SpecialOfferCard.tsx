import Image from 'next/image'
import Link from 'next/link'
import { resolveImageUrl } from '@/lib/images'
import type { SpecialOffer } from '@shared/types/specialOffer'

/**
 * The bonus type whose offers carry a Claim button.
 *
 * WHY A TYPE AND NOT THE LINK. Claim used to appear on any offer that happened
 * to carry an affiliate URL, which made the card's primary action a property of
 * the data rather than an editorial decision: filing a bonus under "Free Spins"
 * or "Cashback" still produced a Claim button, because those offers have links
 * too. Claim now means one thing — this is a Special Offer — and whether the
 * offer has a link of its own no longer decides it.
 */
export const CLAIMABLE_BONUS_CATEGORY = 'special-offers'

/** The grid offer cards sit in: 3 / 2 / 1 across. */
export const OFFER_GRID = 'grid grid-cols-1 gap-[18px] sm:grid-cols-2 min-[61.25rem]:grid-cols-3'

/** Up to two initials, for a casino with no logo artwork. */
function initials(name: string): string {
  return name
    .split(/\s+/)
    .map((w) => w[0])
    .join('')
    .slice(0, 2)
    .toUpperCase()
}

/** The gift mark before an amount — the mockup's `.amt` icon. */
function Gift() {
  return (
    <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" className="mt-[2px] shrink-0">
      <rect x="3" y="8" width="18" height="13" rx="2" />
      <path d="M12 8v13M3 12h18M12 8c-2-4-6-4-6-1s6 1 6 1zm0 0c2-4 6-4 6-1s-6 1-6 1z" />
    </svg>
  )
}

function Arrow() {
  return (
    <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
      <path d="M5 12h14M13 6l6 6-6 6" />
    </svg>
  )
}

function Stars({ rating, className = '' }: { rating: number; className?: string }) {
  return (
    <span className={`leading-none tracking-[1px] text-gold ${className}`} role="img" aria-label={`${rating} out of 5`}>
      {'★'.repeat(rating)}
      <span className="text-star-empty" aria-hidden>
        {'★'.repeat(5 - rating)}
      </span>
    </span>
  )
}

/** The logo plate both shapes share — the mockup's `.of .lg`. */
function Plate({ logo, label, className = 'h-[60px] w-[60px]' }: { logo: string | null; label: string; className?: string }) {
  return (
    <span
      aria-hidden
      className={`of-lg flex shrink-0 items-center justify-center overflow-hidden rounded-xl border-[1.5px] border-line bg-white p-1.5 font-display text-[15px] font-black text-navy ${className}`}
    >
      {logo ? (
        <Image src={logo} alt="" width={120} height={120} sizes="60px" className="h-full w-full object-contain" />
      ) : (
        initials(label)
      )}
    </span>
  )
}

/**
 * An offer card for the listing grids, in the language of the mockup's offer
 * rows (`.of`): the casino's logo beside whose offer it is and its stars, the
 * offer's name, the amount on the pale red pill, then the actions. The whole
 * card opens the offer (the title link is stretched over it); the buttons sit
 * above that layer.
 *
 * `logo` lets a casino page pass its own logo: the offers it lists arrive
 * without their casino attached, and every one of them is that casino's.
 */
export default function SpecialOfferCard({ offer, logo: logoOverride }: { offer: SpecialOffer; logo?: string | null }) {
  const logo = logoOverride ?? resolveImageUrl(offer.casino?.image_path ?? offer.image_path)
  const casinoName = offer.casino?.name ?? ''

  // Claim is a property of the bonus TYPE, not of whether a link happens
  // to be filled in. See CLAIMABLE_BONUS_CATEGORY.
  const claimable = offer.bonus_category_slug === CLAIMABLE_BONUS_CATEGORY

  return (
    <article className="of-card relative flex flex-col gap-3 rounded-[14px] border-[1.5px] border-line bg-paper p-4 sm:p-[18px]">
      <div className="flex items-center gap-3.5">
        <Plate logo={logo} label={casinoName || offer.title} />
        <div className="min-w-0">
          {/* WHOSE bonus this is, above its name: the first thing someone
              comparing offers needs. Omitted when the casino is not loaded. */}
          <p className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.06em] text-muted">
            {casinoName && <span className="[overflow-wrap:anywhere]">{casinoName}</span>}
            <Stars rating={offer.rating} className="text-[11px] tracking-normal" />
          </p>
          <h3 className="mt-0.5 font-display text-[17px] font-bold leading-[1.25] text-ink [overflow-wrap:anywhere]">
            <Link href={`/special-offers/${offer.slug}`} className="after:absolute after:inset-0 after:rounded-[14px] after:content-['']">
              {offer.title}
            </Link>
          </h3>
        </div>
      </div>
      {offer.bonuses && (
        <p className="inline-flex items-start gap-1.5 self-start rounded-lg bg-brand-tint px-2.5 py-[5px] text-[13.5px] font-bold leading-[1.3] text-brand-dark [overflow-wrap:anywhere]">
          <Gift />
          {offer.bonuses}
        </p>
      )}
      <div className="relative z-10 mt-auto flex gap-2 pt-1">
        {/*
          * Claim belongs to the Special Offers bonus type and to nothing else.
          *
          *   Special Offers + link   →  Details · Claim → the casino
          *   Special Offers, NO link →  Claim alone, leading to the offer's own
          *                              page, where the terms and the operator
          *                              are.
          *   any other bonus type    →  Details alone.
          */}
        {!(claimable && !offer.affiliate_url) && (
          <Link href={`/special-offers/${offer.slug}`} className="btn-n min-h-11 flex-1 px-3 text-sm">
            Details<span className="sr-only"> — {offer.title}</span>
          </Link>
        )}
        {claimable && (
          offer.affiliate_url ? (
            <a href={offer.affiliate_url} target="_blank" rel="nofollow sponsored noopener" className="btn-r min-h-11 flex-1 px-3 text-sm">Claim</a>
          ) : (
            // No affiliate URL of its own: the offer's page is the only place
            // that can lead to the operator. An internal link, so no sponsored rel.
            <Link href={`/special-offers/${offer.slug}`} className="btn-r min-h-11 flex-1 px-3 text-sm">Claim</Link>
          )
        )}
      </div>
    </article>
  )
}

/**
 * An offer as a row inside a box score — `.of` in
 * sites/netbetus-redesign.html: the logo plate, whose offer it is with its
 * stars, its name, the amount on the pale red pill, and on the right the way
 * in. The whole row opens the offer (the title link is stretched over it); on
 * hover the plate's edge turns navy and the arrow disc red (globals.css).
 *
 * The SAME Claim rule as the card: Claim only for the Special Offers type —
 * to the casino when the offer has a link, to its own page when it has none.
 * Any other type shows the arrow disc, which is decoration: the row's own
 * link already says where it goes.
 *
 * `kicker` defaults to the casino's name; a casino page passes the bonus type
 * instead, since every row there is that casino's. `claim={false}` is that
 * page's list, which has only ever led to each offer's own page — never
 * straight to the casino. `heading` is the title's level: `h4` under a box's
 * `h3`, `h3` where the rows sit under an `h2`.
 */
export function OfferRow({
  offer,
  logo: logoOverride,
  kicker: kickerOverride,
  claim = true,
  heading: Heading = 'h4',
}: {
  offer: SpecialOffer
  logo?: string | null
  kicker?: string | null
  claim?: boolean
  heading?: 'h3' | 'h4'
}) {
  const logo = logoOverride ?? resolveImageUrl(offer.casino?.image_path ?? offer.image_path)
  const claimable = offer.bonus_category_slug === CLAIMABLE_BONUS_CATEGORY
  const kicker = kickerOverride ?? offer.casino?.name ?? offer.bonus_category_name ?? ''

  return (
    <li className="of relative grid grid-cols-[48px_minmax(0,1fr)_auto] items-center gap-3 rounded-xl px-2.5 py-3 sm:grid-cols-[60px_minmax(0,1fr)_auto] sm:gap-3.5">
      <Plate logo={logo} label={kicker || offer.title} className="h-12 w-12 sm:h-[60px] sm:w-[60px]" />
      <div className="min-w-0">
        <p className="flex flex-wrap items-center gap-2 text-xs font-bold uppercase tracking-[0.06em] text-muted">
          {kicker && <span className="[overflow-wrap:anywhere]">{kicker}</span>}
          <Stars rating={offer.rating} className="text-[11px] tracking-normal" />
        </p>
        <Heading className="mt-0.5 font-display text-[17px] font-bold leading-[1.25] text-ink [overflow-wrap:anywhere]">
          <Link href={`/special-offers/${offer.slug}`} className="after:absolute after:inset-0 after:rounded-xl after:content-['']">
            {offer.title}
          </Link>
        </Heading>
        {offer.bonuses && (
          <p className="mt-1.5 inline-flex items-start gap-1.5 rounded-lg bg-brand-tint px-2.5 py-[5px] text-[13.5px] font-bold leading-[1.3] text-brand-dark [overflow-wrap:anywhere]">
            <Gift />
            {offer.bonuses}
          </p>
        )}
      </div>
      {claim && claimable ? (
        <span className="relative z-10">
          {offer.affiliate_url ? (
            <a href={offer.affiliate_url} target="_blank" rel="nofollow sponsored noopener" className="btn-r min-h-11 px-3.5 text-sm">Claim</a>
          ) : (
            // No affiliate URL of its own: the offer's page is the only place
            // that can lead to the operator. An internal link, so no sponsored rel.
            <Link href={`/special-offers/${offer.slug}`} className="btn-r min-h-11 px-3.5 text-sm">Claim</Link>
          )}
        </span>
      ) : (
        <span aria-hidden className="of-go flex h-11 w-11 items-center justify-center rounded-full border-[1.5px] border-line-soft text-navy">
          <Arrow />
        </span>
      )}
    </li>
  )
}
