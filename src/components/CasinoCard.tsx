import Image from 'next/image'
import Link from 'next/link'
import { resolveImageUrl } from '@/lib/images'
import { COPY } from '@/constants/copy'
import type { CasinoWithAttachment } from '@shared/types/casino'

/** How many region chips a card shows before collapsing the rest into a count. */
const REGIONS_SHOWN = 2

function Stars({ rating }: { rating: number }) {
  // `Math.round` rather than a partial star: the ratings are whole or half
  // numbers and a half-filled glyph reads as a rendering fault. The exact
  // figure is on the score plate either way.
  const filled = Math.round(rating)

  return (
    <span className="inline-flex items-center text-[15px] leading-none tracking-[1px]" role="img" aria-label={`Rated ${rating} out of 5`}>
      {Array.from({ length: 5 }, (_, i) => (
        <span key={i} className={i < filled ? 'text-gold' : 'text-star-empty'} aria-hidden>
          ★
        </span>
      ))}
    </span>
  )
}

/**
 * The grid the scorecards sit in — the mockup's `.cgrid`: three across from
 * 980px, two from 640px, one on a phone. Callers render
 * `<ol className={CASINO_GRID}>`; the order of the list is the ranking.
 */
export const CASINO_GRID = 'grid grid-cols-1 gap-[18px] sm:grid-cols-2 min-[61.25rem]:grid-cols-3'

/**
 * A casino as a scorecard — `.sc` in sites/netbetus-redesign.html: a navy
 * score bar on top, then the logo beside the name, its stars and the regions
 * it accepts, the bonus in a red-ruled box, and the two actions. On hover or
 * keyboard focus the card lifts and a red rule draws across the score bar
 * (globals.css).
 *
 * NO RANK NUMBER — the network rule is that no casino card shows one, so the
 * mockup's "No. 1" corner is the score's label instead; the `<ol>` order is
 * the ranking. `rank` is still accepted so callers did not have to change.
 * The score is `casino.rating`, the chips `countries` — real attached data.
 */
export default function CasinoCard({
  casino,
}: {
  casino: CasinoWithAttachment
  rank?: number
}) {
  // The casino's "Image" (logo), NOT the wide "Banner Image" used big on the
  // casino page. Falls back to the banner if there is no Image.
  const image = resolveImageUrl(casino.image_path ?? casino.banner_image)

  const regions = casino.countries ?? []
  const shownRegions = regions.slice(0, REGIONS_SHOWN)
  const extraRegions = regions.length - shownRegions.length

  return (
    <li className="sc flex flex-col overflow-hidden rounded-[14px] border-[1.5px] border-line bg-paper">
      <div className="sbar relative flex items-center justify-between gap-3 bg-navy px-4 py-3 text-white">
        <span className="cond-75 font-display text-[15px] font-extrabold uppercase tracking-[0.08em] text-night-ink">{COPY.casinos.rating}</span>
        <span className="cond-75 rounded-md border border-night-line bg-plate px-2.5 py-0.5 font-display text-2xl font-black tabular-nums text-score">
          {casino.rating.toFixed(1)}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-[18px]">
        <div className="flex items-center gap-3.5">
          {/* The logo plate. WHITE: operator logos arrive with their own white
              ground baked in. With no artwork the operator's NAME fills it. */}
          <div className="flex h-16 w-24 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-line bg-white p-1.5">
            {image ? (
              <Image src={image} alt={`${casino.name} logo`} width={192} height={128} sizes="96px" className="h-full w-full object-contain" />
            ) : (
              <span className="text-center text-[13px] font-extrabold leading-tight text-ink [overflow-wrap:anywhere]">{casino.name}</span>
            )}
          </div>
          <div className="min-w-0">
            <h3 className="font-display text-[23px] font-extrabold leading-[1.05] text-ink [overflow-wrap:anywhere]">{casino.name}</h3>
            <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[13px] font-semibold text-ink-soft">
              <Stars rating={casino.rating} />
              {shownRegions.length > 0 && (
                <ul role="list" className="flex flex-wrap gap-1.5" aria-label="Accepts players from">
                  {shownRegions.map((country) => (
                    <li key={country.id} className="rounded-full bg-win-bg px-2 py-[3px] text-[11px] font-bold tracking-[0.04em] text-win">
                      {country.name}
                    </li>
                  ))}
                  {extraRegions > 0 && (
                    /* A count, not a tooltip: the full list is on the review
                       page, and a hover affordance is invisible on a phone. */
                    <li className="rounded-full bg-surface px-2 py-[3px] text-[11px] font-bold text-ink-soft">+{extraRegions} more</li>
                  )}
                </ul>
              )}
            </div>
          </div>
        </div>

        {casino.bonuses && (
          <div className="rounded-[10px] border-[1.5px] border-brand bg-brand-tint px-3.5 py-2.5">
            <p className="cond-80 text-[11.5px] font-extrabold tracking-[0.12em] text-brand-dark">Bonus</p>
            <p className="font-display text-[17px] font-bold leading-[1.3] text-ink [overflow-wrap:anywhere]">{casino.bonuses}</p>
          </div>
        )}

        <div className="mt-auto grid grid-cols-2 gap-2">
          <a
            href={casino.attachment.affiliate_url}
            target="_blank"
            rel="nofollow sponsored noopener"
            className="btn-r min-h-11 px-2.5 text-sm whitespace-nowrap"
          >
            {COPY.casinos.visitCasino}
          </a>
          <Link href={`/casinos/${casino.slug}`} className="btn-n min-h-11 px-2.5 text-sm whitespace-nowrap">
            {COPY.casinos.readReview}
            <span className="sr-only"> — {casino.name}</span>
          </Link>
        </div>
      </div>
    </li>
  )
}
