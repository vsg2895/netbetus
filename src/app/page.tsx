import type { Metadata } from 'next'
import { notFound } from 'next/navigation'
import Link from 'next/link'
import { getBonusArea, getCategories, getCategory, getSpecialOffers } from '@/lib/api'
import type { BonusSection } from '@/lib/api'
import { buildItemListSchema, buildWebPageSchema, jsonLdScript, buildFaqSchema, SHARE_IMAGES } from '@/lib/seo'
import { COPY } from '@/constants/copy'
import { FAQ_ITEMS } from '@/constants/faq'
import CasinoCard, { CASINO_GRID } from '@/components/CasinoCard'
import BonusCategoryNav from '@/components/BonusCategoryNav'
import BonusGroups from '@/components/BonusGroups'
import CategoryNav from '@/components/CategoryNav'
import FaqAccordion from '@/components/FaqAccordion'
import SpecialOfferCard, { OFFER_GRID } from '@/components/SpecialOfferCard'
import type { Category } from '@shared/types/category'
import type { CasinoWithAttachment } from '@shared/types/casino'
import type { SpecialOffer } from '@shared/types/specialOffer'
import { SITE_URL } from '@/lib/config'
import { casinosHeading } from '@/lib/categories'

/** Offers shown per bonus type in the home page's Bonuses section — one box score. */
const HOME_BONUSES_PER_CATEGORY = 3

const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME ?? ''
const YEAR = new Date().getFullYear()

type Props = { searchParams: Promise<{ category?: string; page?: string }> }

// Resolve the selected category (default = first/highest-priority) for the home casinos section.
async function resolveCategory(searchParams: Props['searchParams']) {
  const sp = await searchParams
  const categories = (await getCategories()).data
  const selected =
    sp.category && categories.some((c) => c.slug === sp.category) ? sp.category : categories[0]?.slug
  return { categories: categories as Category[], selected }
}

export async function generateMetadata(): Promise<Metadata> {
  const title = `${COPY.home.homeTitle} ${YEAR} | ${SITE_NAME}`
  const description = COPY.home.metaDescription
  return {
    title,
    description,
    alternates: { canonical: '/' },
    openGraph: { type: 'website', url: '/', siteName: SITE_NAME, title, description, images: SHARE_IMAGES },
    twitter: { card: 'summary_large_image', title, description, images: SHARE_IMAGES },
  }
}

export default async function HomePage({ searchParams }: Props) {
  /*
   * THE HOME PAGE HAS ONE PAGE, so `?page=2` is a page past the end.
   *
   * Nothing here is paginated (the full list is /casinos), yet `/?page=2` and
   * every other number a crawler guessed answered 200 with the whole home page
   * and an `index` robots tag: a duplicate of `/` at a URL of its own. A 404
   * says it is not a page at all, the rule every paginated listing here applies
   * past its last page. `?page=1` never reaches this: proxy.ts 301s it to `/`.
   */
  if (Math.max(1, Number((await searchParams).page) || 1) > 1) notFound()

  const { categories, selected } = await resolveCategory(searchParams)

  const [categoryRes, offersRes, anyOffersRes, bonusRes] = await Promise.allSettled([
    selected ? getCategory(selected) : Promise.resolve(null),
    getSpecialOffers(selected, 6),
    // Site-wide, unfiltered, limit 1 — just "does a visible offer exist at all?".
    // Runs alongside the others, so it costs no extra round-trip of latency, and
    // the public endpoint already excludes offers whose visibility is off.
    getSpecialOffers(undefined, 1),
    // The bonus TYPES: the chip row under the hero AND the per-type Bonuses
    // section further down, so each type brings its first
    // HOME_BONUSES_PER_CATEGORY offers (one full row of the three-up grid).
    // The chips only read names, marks and counts, which the server counts
    // over the unlimited set. allSettled means a site without the Bonus area
    // renders neither, and falls back to the plain Special offers grid.
    getBonusArea(HOME_BONUSES_PER_CATEGORY),
  ])

  // Empty when the site does not publish the Bonus area, or when the
  // request failed — the strip renders nothing either way.
  const bonusSections: BonusSection[] = bonusRes.status === 'fulfilled' ? bonusRes.value : []

  const catData =
    categoryRes.status === 'fulfilled' && categoryRes.value ? categoryRes.value.data : null
  const casinos: CasinoWithAttachment[] = catData?.casinos ?? []
  const activeCategory = catData?.category ?? null
  // "See More" is only an affordance when there is actually more: compare the
  // category's full count against the rows this page received, rather than
  // hard-coding the page size on both sides where the two could drift apart.
  const hasMoreCasinos = (catData?.meta?.total ?? 0) > casinos.length
  // Offers are already scoped to the selected category and capped by the backend (?category=&limit=).
  const topOffers: SpecialOffer[] = offersRes.status === 'fulfilled' ? offersRes.value.data : []

  // Whether ANY special offer is visible on this site. Drives the hero CTA:
  // a button leading to an empty page is worse than no button. On a failed
  // request this stays false, so the CTA hides rather than promising content
  // that may not be there.
  const anyOffersVisible: boolean =
    anyOffersRes.status === 'fulfilled' && anyOffersRes.value.data.length > 0

  // Organization schema is emitted site-wide from the root layout; the home
  // page only adds its page-specific ItemList of top casinos.
  //
  // The list is the SELECTED category, not the whole catalogue, so it is named
  // and addressed as that category — it previously claimed the generic name
  // "Top Casinos at <brand>" and pointed at /casinos, describing neither the
  // rows below it nor a URL that renders them.
  const listSchema = buildItemListSchema(
    activeCategory ? `${activeCategory.name} — ${COPY.home.topCasinosTitle}` : COPY.home.topCasinosTitle,
    selected ? `${SITE_URL}/categories/${selected}` : `${SITE_URL}/casinos`,
    casinos.map((c, i) => ({ position: i + 1, name: c.name, url: `${SITE_URL}/casinos/${c.slug}` })),
  )

  const graph = [
    buildWebPageSchema({
      // Mirrors the actual <title>. The previous "Best Online Casinos <year>"
      // was generic boilerplate shipped identically by the sibling domains and
      // matched neither this page's title nor its H1.
      name: `${COPY.home.homeTitle} ${YEAR}`,
      url: SITE_URL,
      description: COPY.home.metaDescription,
    }),
    listSchema,
    // Same array the section below renders — markup-only FAQ is a violation.
    buildFaqSchema(SITE_URL, FAQ_ITEMS),
  ]

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(graph) }} />

      <main>
        {/* Hero — the claim on the cool page, left-aligned and condensed, with
            the two ways in. */}
        <section>
          <div className="mx-auto max-w-[1200px] px-4 pb-10 pt-12 sm:pb-14 sm:pt-16">
            <div className="max-w-[900px]">
              <p className="chip-dot cond-80 inline-flex items-center gap-2 rounded-full border border-line bg-paper px-3 py-1.5 font-display text-[13px] font-extrabold tracking-[0.12em] text-navy">
                {COPY.home.heroEyebrow}
              </p>
              <h1 className="cond mt-5 font-display text-[clamp(44px,13vw,52px)] font-black leading-[0.88] text-balance text-ink [overflow-wrap:break-word] sm:text-[clamp(52px,8vw,112px)]">
                {COPY.home.heroHeadline} <em className="not-italic text-brand">{COPY.home.heroHighlight}</em>
              </h1>
              <p className="mt-[22px] max-w-[520px] text-lg text-ink-soft">{COPY.home.heroSubtitle}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <Link href="/casinos" className="btn-r min-h-12 px-[22px] text-[15px]">
                  {COPY.home.featuredCasinos}
                </Link>
                {anyOffersVisible && (
                  <Link href="/special-offers" className="btn-n min-h-12 px-[22px] text-[15px]">
                    {COPY.home.specialOffers}
                  </Link>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* The rankings — category filters, the scorecards, then the board of
            what every review checks. */}
        <section className="pb-14 pt-4 sm:pb-[72px]" aria-labelledby="top-casinos-heading">
          <div className="mx-auto max-w-[1200px] px-4">
            <p className="lab">{COPY.home.rankingLabel}</p>
            <h2 id="top-casinos-heading" className={`mt-2 ${SECTION_H2}`}>
              {COPY.home.topCasinosTitle}
            </h2>
            <p className="mt-3 max-w-[540px] text-ink-soft">{COPY.home.topCasinosSubtitle}</p>

            {categories.length > 0 && selected && (
              <div className="mt-6">
                <CategoryNav categories={categories} selected={selected} />
              </div>
            )}

            {casinos.length === 0 ? (
              <p className="mt-6 rounded-[14px] border border-dashed border-line-soft bg-paper p-10 text-center text-muted">
                {COPY.casinos.noResults}
              </p>
            ) : (
              <ol className={`mt-6 ${CASINO_GRID}`}>
                {casinos.map((casino, i) => (
                  <CasinoCard key={casino.id} casino={casino} rank={i + 1} />
                ))}
              </ol>
            )}

            {activeCategory && hasMoreCasinos && (
              <div className="mt-6 flex justify-center">
                <Link href={`/categories/${selected}`} className="btn-n min-h-12 px-[22px] text-[15px]">
                  {COPY.home.seeMoreCasinos}<span className="sr-only"> — {casinosHeading(activeCategory.name)}</span> <span aria-hidden>→</span>
                </Link>
              </div>
            )}

            {/* The board — the four things every review checks. A statement of
                method, the same for every casino; it rates nothing. */}
            <aside aria-labelledby="board-heading" className="mt-10 rounded-2xl bg-navy p-4 text-white shadow-[0_30px_60px_-30px_rgba(27,34,48,0.6)] sm:p-5">
              <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-night-line pb-3.5">
                <h2 id="board-heading" className="cond-75 font-display text-xl font-extrabold tracking-[0.04em]">{COPY.home.boardTitle}</h2>
                <span className="text-xs font-semibold text-night-ink">{COPY.home.boardNote}</span>
              </div>
              <ul className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2 min-[61.25rem]:grid-cols-4" role="list">
                {COPY.home.boardChecks.map((check) => (
                  <li key={check.key} className="grid grid-cols-[44px_minmax(0,1fr)] grid-rows-[auto_1fr] gap-3.5 rounded-xl border border-night-line bg-navy-2 p-4">
                    <span aria-hidden className="flex h-11 w-11 items-center justify-center rounded-[10px] border border-night-line bg-navy-2">
                      <CheckIcon name={check.key} />
                    </span>
                    <div className="min-w-0">
                      <h3 className="cond-80 font-display text-[19px] font-bold leading-[1.1] tracking-[0.02em]">{check.title}</h3>
                      <p className="mt-0.5 text-[13px] text-night-ink">{check.text}</p>
                    </div>
                    <p className="checked cond-75 col-span-full inline-flex items-center gap-1.5 self-end font-display text-[13px] font-extrabold uppercase tracking-[0.1em] text-signal">
                      {COPY.home.boardStatus}
                    </p>
                  </li>
                ))}
              </ul>
              <p className="mt-3 text-[13px] text-night-ink">{COPY.home.boardFooter}</p>
            </aside>
          </div>
        </section>

        {/* Bonus types as scoreboard tiles on the navy band. Renders nothing
            without a Bonus area. */}
        {bonusSections.length > 0 && (
          <section className="bg-navy py-14 text-white sm:py-[72px]">
            <div className="mx-auto max-w-[1200px] px-4">
              <BonusCategoryNav sections={bonusSections} />
            </div>
          </section>
        )}

        {/* Bonuses — one box score per type, built from the same getBonusArea
            payload as the tiles and the menus. A site without the Bonus area
            keeps the flat grid below. */}
        {bonusSections.length > 0 ? (
          <section className="py-14 sm:py-[72px]" aria-labelledby="bonus-heading">
            <div className="mx-auto max-w-[1200px] px-4">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="lab">{COPY.home.bonusLabel}</p>
                  <h2 id="bonus-heading" className={`mt-2 ${SECTION_H2}`}>
                    {COPY.home.bonus}
                  </h2>
                </div>
                <Link href="/special-offers" className="-my-3 inline-flex min-h-11 items-center py-3 font-bold text-brand-dark transition-colors hover:text-ink">
                  {COPY.home.viewAll}<span className="sr-only"> bonuses</span> <span aria-hidden className="ml-1">→</span>
                </Link>
              </div>
              <BonusGroups sections={bonusSections} />
            </div>
          </section>
        ) : topOffers.length > 0 && (
          <section className="py-14 sm:py-[72px]" aria-labelledby="offers-heading">
            <div className="mx-auto max-w-[1200px] px-4">
              <div className="flex flex-wrap items-end justify-between gap-4">
                <div>
                  <p className="lab">{COPY.home.bonusLabel}</p>
                  <h2 id="offers-heading" className={`mt-2 ${SECTION_H2}`}>
                    {COPY.home.specialOffers}
                  </h2>
                </div>
                <Link href="/special-offers" className="-my-3 inline-flex min-h-11 items-center py-3 font-bold text-brand-dark transition-colors hover:text-ink">
                  {COPY.home.viewAll}<span className="sr-only"> special offers</span> <span aria-hidden className="ml-1">→</span>
                </Link>
              </div>
              <div className={`mt-6 ${OFFER_GRID}`}>
                {topOffers.map((offer) => (
                  <SpecialOfferCard key={offer.id} offer={offer} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* How we review — Deposit → Play → Withdraw, each card chained to the
            next by a red chevron (globals.css). */}
        <section className={`pb-14 sm:pb-[72px] ${bonusSections.length > 0 || topOffers.length > 0 ? '' : 'pt-14 sm:pt-[72px]'}`} aria-labelledby="method-heading">
          <div className="mx-auto max-w-[1200px] px-4">
            <p className="lab">{COPY.home.methodLabel}</p>
            <h2 id="method-heading" className={`mt-2 ${SECTION_H2}`}>
              {COPY.home.methodTitle}
            </h2>
            <p className="mt-3 max-w-[540px] text-ink-soft">{COPY.home.methodSubtitle}</p>
            <ol className="mt-[30px] grid grid-cols-1 gap-[18px] md:grid-cols-3">
              {COPY.home.methodSteps.map((step) => (
                <li key={step.no} className="fs relative rounded-[14px] border-[1.5px] border-line bg-paper p-6 md:p-5 min-[61.25rem]:p-6">
                  <p aria-hidden className="cond font-display text-[64px] font-black leading-[0.85] text-brand">{step.no}</p>
                  <p className="cond-80 mt-3 font-display text-[13px] font-extrabold tracking-[0.12em] text-muted">{step.verb}</p>
                  <h3 className="mt-1 font-display text-[22px] font-extrabold text-ink">{step.title}</h3>
                  <p className="mt-2.5 text-[15px] text-ink-soft">{step.body}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        {/* FAQ — the heading and the state notice on the left (sticky on a wide
            screen), the accordion on the right. Every answer is in the HTML,
            which the FAQPage schema above requires. */}
        <section aria-labelledby="faq-heading">
          <div className="mx-auto grid max-w-[1200px] grid-cols-1 items-start gap-10 px-4 min-[61.25rem]:grid-cols-[minmax(0,0.8fr)_minmax(0,1.2fr)]">
            <div className="min-[61.25rem]:sticky min-[61.25rem]:top-[96px]">
              <p className="lab">{COPY.home.faqLabel}</p>
              <h2 id="faq-heading" className="cond mt-2 font-display text-[40px] font-black leading-[0.9] text-ink sm:text-[clamp(40px,5.4vw,68px)]">
                {COPY.home.faqTitle}
              </h2>
              <div className="mt-5 rounded-[14px] bg-navy px-5 py-[18px] text-white">
                <p className="cond-80 flex items-center gap-2 font-display text-[17px] font-bold tracking-[0.04em]">
                  <svg aria-hidden width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-brand-soft)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" className="shrink-0">
                    <path d="M12 21s-7-6.2-7-11.5A7 7 0 0 1 19 9.5C19 14.8 12 21 12 21z" />
                    <circle cx="12" cy="9.5" r="2.5" />
                  </svg>
                  {COPY.home.stateTitle}
                </p>
                <p className="mt-1.5 text-sm text-night-ink">{COPY.home.stateBody}</p>
              </div>
            </div>
            <FaqAccordion items={FAQ_ITEMS} />
          </div>
        </section>
      </main>
    </>
  )
}

/** A section heading — the mockup's `.sh h2`: narrow capitals, very large. */
const SECTION_H2 = 'cond font-display text-[40px] font-black leading-[0.9] text-ink [overflow-wrap:break-word] sm:text-[clamp(40px,6vw,76px)]'

/** The four check icons on the board, from the mockup. Decoration only. */
function CheckIcon({ name }: { name: string }) {
  const paths: Record<string, React.ReactNode> = {
    payouts: (
      <>
        <rect x="2" y="6" width="20" height="13" rx="2" />
        <circle cx="12" cy="12.5" r="2.5" />
      </>
    ),
    terms: (
      <>
        <path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z" />
        <path d="M14 3v6h6M8 13h8M8 17h5" />
      </>
    ),
    licence: (
      <>
        <path d="M12 3 4 6v6c0 5 3.5 8 8 9 4.5-1 8-4 8-9V6z" />
        <path d="m9 12 2 2 4-4" />
      </>
    ),
    support: <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,
  }
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
      {paths[name]}
    </svg>
  )
}
