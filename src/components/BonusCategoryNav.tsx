import Link from 'next/link'
import { resolveImageUrl } from '@/lib/images'
import { COPY } from '@/constants/copy'
import type { BonusSection } from '@/lib/api'
import { evenColumns, SM_COLS, WIDE_COLS } from '@/lib/grid'

/**
 * The catch-all heading, which the tiles deliberately leave out.
 *
 * Every offer not filed under a real type lands under "Special Offers", so it
 * is not a type at all — it is the whole area, already reachable from the nav
 * and the offers page. Hidden here rather than in the admin: the admin's
 * "Shown" switch would also remove it from the menu and the sections.
 */
const CATCH_ALL_SLUG = 'special-offers'


/**
 * "Browse By Bonus Type", from sites/netbetus-redesign.html (`.tiles` on the
 * navy band): one scoreboard tile per bonus type — its number of offers in
 * big gold figures over its name in narrow capitals, with the type's icon in
 * the corner. A tile turns red on hover and opens that type's own page.
 *
 * Two across on a phone; from a tablet up, as many across as fill every row
 * (`evenColumns`, lib/grid.ts) — up to four on a tablet, up to six on a wide screen. The counts
 * are the SITE's — active, claimable, owned by a casino attached here —
 * resolved server-side, so a tile never promises more than its page has; the
 * eyebrow is their sum. Renders nothing when every type is empty.
 *
 * The band itself is the caller's (page.tsx), so this only draws what sits on
 * it — light text, for a navy ground.
 */
export default function BonusCategoryNav({ sections }: { sections: BonusSection[] }) {
  const types = sections.filter((section) => section.slug !== CATCH_ALL_SLUG)
  if (types.length === 0) return null

  const total = types.reduce((sum, section) => sum + section.offers_count, 0)

  return (
    <nav aria-labelledby="bonus-types-heading">
      <p className="lab !text-brand-soft">
        {total} {total === 1 ? 'offer' : 'offers'}
      </p>
      <h2 id="bonus-types-heading" className="cond mt-2 font-display text-[40px] font-black leading-[0.9] text-white sm:text-[clamp(40px,6vw,76px)]">
        {COPY.home.bonusTypesTitle}
      </h2>
      <ul className={`mt-[26px] grid grid-cols-2 gap-2.5 ${SM_COLS[evenColumns(types.length, 4)]} ${WIDE_COLS[evenColumns(types.length, 6)]}`} role="list">
        {types.map((section) => {
          const icon = resolveImageUrl(section.icon_path)
          const label = section.offers_count === 1 ? COPY.bonusCategory.countOne : COPY.bonusCategory.countMany
          return (
            <li key={section.id}>
              <Link
                href={`/bonuses/${section.slug}`}
                className="tile flex h-full flex-col gap-3 rounded-xl border border-night-line bg-navy-2 p-4 text-white"
              >
                <span className="flex items-start justify-between gap-2">
                  <span className="tile-n cond-75 font-display text-[42px] font-black leading-[0.9] tabular-nums text-score sm:text-[52px]">
                    {section.offers_count}
                    <span className="sr-only"> {label}:</span>
                  </span>
                  {/* The type's own icon, as in the Bonuses menu. A plain <img>:
                      next/image refuses SVG. alt="" because the label names it. */}
                  {icon && <img src={icon} alt="" width={24} height={24} className="h-6 w-6 shrink-0" />}
                </span>
                <span className="cond-80 font-display text-base font-bold leading-[1.15] tracking-[0.03em] [overflow-wrap:anywhere]">
                  {section.name}
                </span>
              </Link>
            </li>
          )
        })}
      </ul>
    </nav>
  )
}
