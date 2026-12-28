import Link from 'next/link'
import { COPY } from '@/constants/copy'
import { OfferRow } from '@/components/SpecialOfferCard'
import type { BonusSection } from '@/lib/api'

/**
 * A box score — `.bx` in sites/netbetus-redesign.html: a navy head closed by
 * a red rule, carrying the title (and, optionally, a count pill and a link),
 * over a list of offer rows. The home Bonuses, a casino page's offers and an
 * offer page's "More …" all use it, so every offer list on the site has the
 * same frame.
 *
 * `id` is set by the home page to the `#bonus-<slug>` anchor every site's home
 * page exposes.
 */
export function BoxScore({
  title,
  count,
  shown,
  link,
  id,
  children,
}: {
  title: string
  count?: number
  /*
   * How many of `count` this box actually renders.
   *
   * The home page caps each bonus type at HOME_BONUSES_PER_CATEGORY, so the
   * total beside the title was not the number of rows under it — "4 offers"
   * over three. Passing it makes the pill say which it is; leaving it out
   * keeps the old wording for a box that renders everything it counts, which
   * is what CasinoSpecialOffers does.
   */
  shown?: number
  link?: { href: string; label: string; srLabel?: string }
  id?: string
  children: React.ReactNode
}) {
  const headingId = id ? `${id}-heading` : undefined
  return (
    <section
      id={id}
      aria-labelledby={headingId}
      className="flex scroll-mt-24 flex-col overflow-hidden rounded-2xl border-[1.5px] border-line bg-paper"
    >
      {/* One row at every width: the title takes the room, the link keeps its
          own. Below 980px the count always sits under the title, so every head
          is the same height whatever the length of its name — on a phone, and
          side by side in the narrow two-up boxes of a tablet. */}
      <div className="relative flex items-center justify-between gap-3 bg-navy px-4 py-3.5 text-white after:absolute after:inset-x-0 after:bottom-0 after:h-[3px] after:bg-brand after:content-[''] sm:px-[18px]">
        <h3 id={headingId} className="cond-75 flex min-w-0 flex-1 flex-col items-start gap-1.5 font-display uppercase min-[61.25rem]:flex-row min-[61.25rem]:flex-wrap min-[61.25rem]:items-center min-[61.25rem]:gap-x-2.5 text-[21px] font-extrabold leading-[1.1] tracking-[0.02em]">
          <span className="[overflow-wrap:anywhere]">{title}</span>
          {typeof count === 'number' && (
            <span className="rounded-full border border-night-line bg-navy-2 px-2.5 py-[3px] font-sans text-xs font-bold normal-case tracking-normal text-night-ink [font-stretch:100%]">
              {typeof shown === 'number' && shown < count
                ? `Showing ${shown} of ${count}`
                : `${count} ${count === 1 ? 'offer' : 'offers'}`}
            </span>
          )}
        </h3>
        {link && (
          <Link
            href={link.href}
            className="inline-flex min-h-11 shrink-0 items-center whitespace-nowrap rounded-lg border border-night-line px-3 text-[13px] font-bold text-white transition-colors hover:border-brand hover:bg-brand"
          >
            {link.label}
            {link.srLabel && <span className="sr-only"> {link.srLabel}</span>} <span aria-hidden className="ml-1">→</span>
          </Link>
        )}
      </div>
      {children}
    </section>
  )
}

/** The padded list the rows sit in. */
export const BOX_LIST = 'flex flex-col p-2'

/**
 * The home page's Bonuses, from sites/netbetus-redesign.html (`.box`): one box
 * score per bonus type, two across from a tablet up, each with the type's
 * name, its count, a link to its own page, and its offers as rows.
 *
 * Every type's offers are in the server HTML. Each box keeps the
 * `#bonus-<slug>` anchor every site's home page exposes.
 */
export default function BonusGroups({ sections }: { sections: BonusSection[] }) {
  if (sections.length === 0) return null

  // Boxes side by side stretch to the taller one (the grid's default), so a
  // short list leaves room inside its own frame, not a gap under it.
  return (
    <div className="mt-[26px] grid grid-cols-1 gap-5 md:grid-cols-2">
      {sections.map((section) => (
        <BoxScore
          key={section.id}
          id={`bonus-${section.slug}`}
          title={section.name}
          count={section.offers_count}
          shown={section.offers.length}
          link={{ href: `/bonuses/${section.slug}`, label: COPY.home.seeMore, srLabel: section.name }}
        >
          {section.description && <p className="border-b border-line px-4 py-3 text-sm text-ink-soft sm:px-[18px]">{section.description}</p>}
          <ul className={BOX_LIST} role="list">
            {section.offers.map((offer) => <OfferRow key={offer.id} offer={offer} />)}
          </ul>
        </BoxScore>
      ))}
    </div>
  )
}
