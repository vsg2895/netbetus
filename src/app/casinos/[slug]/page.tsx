import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound, permanentRedirect } from 'next/navigation'
import { getCasinos, getCasino } from '@/lib/api'
import { buildCasinoReviewSchema, buildBreadcrumbSchema, buildWebPageSchema, breadcrumbIdFor, jsonLdScript, SHARE_IMAGES } from '@/lib/seo'
import { resolveImageUrl } from '@/lib/images'
import CasinoSpecialOffers from '@/components/CasinoSpecialOffers'
import CasinoReviews from '@/components/CasinoReviews'
import { COPY } from '@/constants/copy'
import { SITE_URL } from '@/lib/config'

const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME ?? ''

type Props = { params: Promise<{ slug: string }> }


/*
 * NO generateStaticParams, deliberately — this route renders on demand.
 *
 * Next classifies a dynamic route from what that function RETURNS: a non-empty
 * list builds `f` (dynamic), an EMPTY list builds a fully static route. A
 * static render then throws DYNAMIC_SERVER_USAGE, because the root layout
 * reads the session cookie for the header's account control and a static
 * render may not touch cookies — taking the whole route down with a 500 for
 * every slug, valid or not.
 *
 * Not hypothetical: that is exactly how /special-offers/[slug] broke on the
 * one site with no visible offers. It was reachable here too, because the
 * params lookup failed CLOSED to an empty list, so one API blip was enough to
 * change the build shape.
 *
 * Removing the function pins the route dynamic whatever the data does.
 * `force-dynamic` is deliberately NOT used: it would also downgrade fetchCache
 * to no-store and send every request to the API, where this leaves the
 * existing per-fetch cache and its tags exactly as they were.
 */

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  try {
    const { data: casino } = await getCasino(slug)
    const title = casino.meta_title ?? `${casino.name} Review`
    // A casino record is shared by every site, so the fallback must carry THIS
    // site's voice — otherwise all four domains ship the same description for
    // the same casino. An admin-set meta_description still wins, and is shared
    // by design; per-site overrides would need columns on the casino_site pivot.
    // An admin-entered meta_description is shared master data, so this site's
    // short signature is appended rather than the value being used verbatim —
    // otherwise filling the field in the admin would put the identical
    // description back on all four domains. No value set: fall back to the
    // site's own full line.
    const description = casino.meta_description
      ? `${casino.meta_description} ${COPY.casinos.reviewSignature}`
      : `${casino.name} — ${COPY.casinos.reviewSummary}`
    // The `title` above is the casino's own meta_title — shared master data, so
    // it is byte-identical on every domain in the network. The share card is
    // where that was most visible: six results, one headline. This site's tail
    // makes the card its own without touching the shared record.
    const shareTitle = `${title} — ${COPY.casinos.reviewTitleTail}`
    // Share cards fell back to the site-wide generated card, so every casino
    // shared identically. The operator's own banner (or logo) is a truthful,
    // page-specific image and needs no extra asset.
    const shareImage = resolveImageUrl(casino.banner_image ?? casino.image_path)
    const images = shareImage
      ? [{ url: shareImage, alt: `${casino.name} — reviewed by ${SITE_NAME}` }]
      : undefined
    return {
      title,
      description,
      alternates: { canonical: `/casinos/${slug}` },
      // No banner and no logo: the site card, not an image-less large card.
      openGraph: { type: 'article', url: `/casinos/${slug}`, siteName: SITE_NAME, title: shareTitle, description, images: images ?? SHARE_IMAGES },
      twitter: { card: 'summary_large_image', title: shareTitle, description, images: shareImage ? [shareImage] : SHARE_IMAGES },
    }
  } catch {
    return { title: COPY.errors.notFound }
  }
}

/**
 * Resolve a TRUNCATED slug to the real one, or return null.
 *
 * Search Console reported `/casinos/7` as a 404. There is no casino "7" and
 * there never was: slugs come from the operator name via spatie/sluggable, and
 * not one of them is numeric. What does exist is `7-bit-casino` — and cutting
 * that at its first hyphen gives exactly the URL that was crawled. Email
 * clients, chat apps and some link parsers end a URL at punctuation, so a
 * hyphenated slug is the one shape that reliably arrives truncated.
 *
 * A PREFIX, and only up to the hyphen. `startsWith(fragment + '-')` means the
 * fragment has to end where a slug segment ends, so `/casinos/7` can reach
 * `7-bit-casino` but `/casinos/bit` cannot reach `bitstarz` — that would be
 * guessing at a substring rather than restoring a cut.
 *
 * EXACTLY ONE MATCH, or nothing. With `7-bit-casino` and a hypothetical
 * `7-bit-casino-vip` both present, `/casinos/7` is genuinely ambiguous and a
 * redirect would be picking one on the visitor's behalf. Ambiguity falls
 * through to the 404, which is the honest answer.
 *
 * Costs nothing on the happy path: it is only reached when `getCasino()` has
 * already failed, and `getCasinos()` is the same cached, `casinos`-tagged fetch
 * the listing and the sitemap use.
 */
async function resolveTruncatedSlug(fragment: string): Promise<string | null> {
  // A fragment that already contains a hyphen is not a cut at a segment
  // boundary — it is just a wrong slug. Bail before spending the fetch.
  if (fragment === '' || fragment.includes('-')) return null

  try {
    const { data: casinos } = await getCasinos()
    const matches = casinos.filter((c) => c.slug.startsWith(`${fragment}-`))

    return matches.length === 1 ? matches[0].slug : null
  } catch {
    // The list being unreachable must not turn a 404 into a 500.
    return null
  }
}

export default async function CasinoDetailPage({ params }: Props) {
  const { slug } = await params

  let casino
  try {
    casino = (await getCasino(slug)).data
  } catch {
    /*
     * Before 404ing, try the one recoverable case: a slug truncated at a
     * hyphen. `permanentRedirect` is a 308, not a 301 — the App Router cannot
     * set an arbitrary status from a page, and 308 is the permanent redirect
     * that preserves the method. Google treats the two identically for
     * canonicalisation, so the signal is the same one a 301 would send.
     */
    const real = await resolveTruncatedSlug(slug)

    if (real !== null) permanentRedirect(`/casinos/${real}`)

    notFound()
  }

  const banner = resolveImageUrl(casino.banner_image)
  const logo = resolveImageUrl(casino.image_path)
  const pageUrl = `${SITE_URL}/casinos/${slug}`
  // Facts for the at-a-glance tiles under the header.
  const categoryCount = (casino.categories ?? []).length
  const liveOffers = (casino.special_offers ?? []).length
  // The short at-a-glance tiles (every one but the regions list). On a phone
  // they sit two across, and with an odd number the last would sit alone
  // beside an empty cell, so it takes the whole row. From `sm` they are one
  // row of exactly that many columns, so none is ever left on its own.
  const shortTiles = ['score', liveOffers > 0 && 'offers', categoryCount > 0 && 'categories', casino.reviewed_at && 'read'].filter(Boolean)
  const loneTile = shortTiles.length % 2 === 1 ? shortTiles[shortTiles.length - 1] : null
  const reviewSchema = buildCasinoReviewSchema(casino)
  const breadcrumb = buildBreadcrumbSchema(
    [
      { name: 'Home', url: SITE_URL },
      { name: 'Casinos', url: `${SITE_URL}/casinos` },
      { name: casino.name, url: pageUrl },
    ],
    pageUrl,
  )
  // One graph per page: the WebPage node anchors this URL into the site graph
  // and points at its own breadcrumb, so the review and the trail are read as
  // parts of one page rather than three unrelated blocks.
  const graph = [
    buildWebPageSchema({
      name: `${casino.name} Review`,
      url: pageUrl,
      // Same composition as the <meta> description in generateMetadata. Passing
      // the raw shared `meta_description` here put an identical WebPage
      // description on all six domains for the same casino.
      description: casino.meta_description
        ? `${casino.meta_description} ${COPY.casinos.reviewSignature}`
        : `${casino.name} — ${COPY.casinos.reviewSummary}`,
      breadcrumbId: breadcrumbIdFor(pageUrl),
      dateModified: casino.updated_at,
    }),
    breadcrumb,
    reviewSchema,
  ]

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(graph) }} />

      <main className="pb-4">
        <div className="mx-auto max-w-[1200px] px-4">
          <nav className="flex flex-wrap gap-x-2 pt-[22px] text-[13px] text-muted" aria-label="Breadcrumb">
            <Link href="/" className="-mx-1 -my-3 inline-block px-1 py-3 transition-colors hover:text-brand-dark">
              Home
            </Link>
            /
            <Link href="/casinos" className="-mx-1 -my-3 inline-block px-1 py-3 transition-colors hover:text-brand-dark">
              Casinos
            </Link>
            /
            <span className="font-semibold text-ink [overflow-wrap:anywhere]">{casino.name}</span>
          </nav>

          {/* The banner as on winpalack: the artwork whole in a 16:5 frame,
              straight under the breadcrumb. Nothing at all without artwork. */}
          {banner && (
            <div className="relative mt-5 aspect-[16/5] overflow-hidden rounded-2xl">
              <Image
                src={banner}
                alt={`${casino.name} banner`}
                fill
                className="object-contain object-center"
                sizes="(max-width: 1232px) 100vw, 1200px"
                preload
                fetchPriority="high"
              />
            </div>
          )}

          {/* The score panel — the mockup's `.side`: the NetBet Score on a navy
              bar, then who this is and its stars on the left, the bonus and
              the way in on the right. */}
          <header className="mt-5 overflow-hidden rounded-2xl border-[1.5px] border-line bg-paper">
            <div className="flex items-center justify-between gap-3 bg-navy px-5 py-3.5 text-white">
              <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-night-ink">{COPY.casinos.rating}</span>
              <span className="cond-75 rounded-md border border-night-line bg-plate px-3 py-0.5 font-display text-[30px] font-black tabular-nums text-score">
                {casino.rating.toFixed(1)}
              </span>
            </div>
            <div className="grid gap-5 p-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,24rem)] lg:items-center lg:gap-10">
              <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
                {logo && (
                  <Image
                    src={logo}
                    alt={`${casino.name} logo`}
                    width={224}
                    height={152}
                    sizes="112px"
                    className="h-[76px] w-28 shrink-0 rounded-[10px] border border-line bg-white object-contain p-1.5"
                  />
                )}
                <div className="min-w-0">
                  <h1 className="cond-75 font-display text-[clamp(34px,10vw,40px)] font-black uppercase leading-[0.95] text-ink [overflow-wrap:anywhere] sm:text-[clamp(40px,4vw,48px)]">
                    {casino.name}
                  </h1>
                  <div className="mt-2 flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-soft">
                    <span className="text-[15px] leading-none tracking-[1px] text-gold" role="img" aria-label={`${casino.rating} out of 5`}>
                      {'★'.repeat(casino.rating)}
                      <span className="text-star-empty" aria-hidden>
                        {'★'.repeat(5 - casino.rating)}
                      </span>
                    </span>
                    <span className="tabular-nums">{casino.rating.toFixed(1)}</span>
                  </div>
                </div>
              </div>

              <div className="flex flex-col gap-3.5">
                {casino.bonuses && (
                  <p className="font-display text-[21px] font-bold leading-[1.25] text-brand-dark [overflow-wrap:anywhere]">{casino.bonuses}</p>
                )}
                <a
                  href={casino.attachment.affiliate_url}
                  target="_blank"
                  rel="nofollow sponsored noopener"
                  className="btn-r min-h-12 px-[22px] text-[15px]"
                >
                  {COPY.casinos.visitCasino}
                </a>
                {/* T&Cs, immediately under the CTA rather than in the footer.
                    A visible terms line beside every bonus figure is a
                    compliance requirement, and the operator's own terms are
                    the only place the full conditions exist. */}
                <p className="text-xs text-muted">
                  18+. T&amp;Cs apply — read the full conditions on the operator&apos;s own site before
                  depositing.{' '}
                  <Link href="/responsible-gambling" className="underline underline-offset-2 hover:text-brand-dark">
                    Play responsibly
                  </Link>
                  .
                </p>
              </div>
            </div>
          </header>

          {/* At a glance — the mockup's `.glance` tiles. Every tile is
              conditional: a casino with no offers or no categories simply
              renders fewer of them. */}
          <section className="mt-10" aria-labelledby="at-a-glance">
            <h2 id="at-a-glance" className={H2D}>
              {casino.name} {COPY.casinos.glanceHeadingTail}
            </h2>
            {/* Two across on a phone — the values are short, so one tile per row
                left most of each line empty — then the short tiles in one row
                and the regions list on its own below. */}
            <dl className={`mt-4 grid grid-cols-2 gap-2.5 sm:gap-3 ${GLANCE_COLS[shortTiles.length]}`}>
              <Glance label={COPY.casinos.rating} wide={loneTile === 'score'}>{casino.rating} out of 5</Glance>
              {liveOffers > 0 && (
                <Glance label="Bonuses listed" wide={loneTile === 'offers'}>
                  {liveOffers} {liveOffers === 1 ? 'bonus' : 'bonuses'} on this page
                </Glance>
              )}
              {categoryCount > 0 && (
                <Glance label="Listed under" wide={loneTile === 'categories'}>
                  {categoryCount} {categoryCount === 1 ? 'category' : 'categories'}
                </Glance>
              )}
              {/* `reviewed_at` is the date a PERSON last read this operator —
                  not `updated_at`, which any field edit bumps. Null means
                  nobody has recorded a reading, and this site must not imply
                  one happened, so the tile is simply absent. */}
              {casino.reviewed_at && (
                <Glance label="Last read" wide={loneTile === 'read'}>
                  <time dateTime={casino.reviewed_at}>
                    {new Date(casino.reviewed_at).toLocaleDateString('en-GB', {
                      day: 'numeric',
                      month: 'long',
                      year: 'numeric',
                    })}
                  </time>
                </Glance>
              )}
              {/* Where the operator accepts players from. Real, attached data —
                  the full list here, where there is room for it, rather than
                  the card's first two. */}
              {casino.countries && casino.countries.length > 0 && (
                <Glance label="Accepts players from" full>
                  <span className="mt-1 flex flex-wrap gap-1.5">
                    {casino.countries.map((country) => (
                      <span key={country.id} className="rounded-full bg-win-bg px-2.5 py-[3px] text-[13px] font-semibold text-win">
                        {country.name}
                      </span>
                    ))}
                  </span>
                </Glance>
              )}
            </dl>
          </section>

          {(casino.description || (casino.categories && casino.categories.length > 0)) && (
            <section className="mt-10" aria-labelledby="full-review">
              <h2 id="full-review" className={H2D}>Full review</h2>
              {casino.description && (
                <div
                  className="prose mt-4 max-w-[72ch] prose-p:text-[17px] prose-p:leading-[1.8]"
                  dangerouslySetInnerHTML={{ __html: casino.description }}
                />
              )}

              {casino.categories && casino.categories.length > 0 && (
                <ul className="mt-6 flex flex-wrap gap-2" role="list" aria-label="Listed under">
                  {casino.categories.map((c) => (
                    <li key={c.id}>
                      <Link
                        href={`/categories/${c.slug}`}
                        className="inline-flex min-h-11 items-center rounded-lg border-[1.5px] border-line-soft bg-paper px-3.5 text-sm font-semibold text-ink transition-colors hover:border-brand"
                      >
                        {c.name}
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          )}

          <CasinoSpecialOffers offers={casino.special_offers ?? []} logo={logo} casinoName={casino.name} />

          {/* Renders nothing at all until this site's "Visitor reviews"
              switch is on in the admin — the component gates itself on the
              endpoint's 404, so no per-site conditional is needed here. */}
          <CasinoReviews casinoSlug={casino.slug} casinoName={casino.name} />
        </div>
      </main>
    </>
  )
}

/** A detail-page section heading — the mockup's `.h2d`. */
const H2D = 'cond-75 font-display text-[clamp(28px,8vw,32px)] font-black leading-none text-ink [overflow-wrap:anywhere] sm:text-[clamp(32px,3.4vw,42px)]'

/** One at-a-glance tile — the mockup's `.gl`. */
/** The at-a-glance row from `sm`: one column per short tile. Literal classes, so Tailwind sees them. */
const GLANCE_COLS: Record<number, string> = {
  1: 'sm:grid-cols-1',
  2: 'sm:grid-cols-2',
  3: 'sm:grid-cols-3',
  4: 'sm:grid-cols-4',
}

function Glance({ label, wide = false, full = false, children }: { label: string; wide?: boolean; full?: boolean; children: React.ReactNode }) {
  // `wide`: a short tile that would sit alone on a phone takes that whole
  // row. `full`: the regions list, a row of its own at every width.
  const span = full ? 'col-span-full' : wide ? 'col-span-2 sm:col-auto' : ''
  return (
    <div className={`min-w-0 rounded-xl border-[1.5px] border-line bg-paper px-3.5 py-3.5 sm:px-[18px] sm:py-4 ${span}`}>
      <dt className="cond-80 font-display text-xs font-extrabold tracking-[0.1em] text-muted">{label}</dt>
      <dd className="mt-1.5 font-display text-[17px] font-bold leading-[1.25] text-ink [overflow-wrap:anywhere] sm:text-[19px]">{children}</dd>
    </div>
  )
}
