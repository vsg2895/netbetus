import type { Metadata } from 'next'
import Image from 'next/image'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { getSpecialOffer } from '@/lib/api'
import { buildBreadcrumbSchema, buildWebPageSchema, breadcrumbIdFor, jsonLdScript, SHARE_IMAGES } from '@/lib/seo'
import { resolveImageUrl } from '@/lib/images'
import { COPY } from '@/constants/copy'
import { SITE_URL } from '@/lib/config'
import BonusTerms from '@/components/BonusTerms'
import OfferVisitTracker from '@/components/OfferVisitTracker'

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

/**
 * The offer's own prose, as plain text — the field an editor actually writes.
 *
 * Measured on the live data before this existed: 18 of 29 offers carry no
 * `bonuses` value, and `bonuses` is a column on the GLOBAL `special_offers`
 * row — identical across every domain in the network, with only 8 distinct
 * values across 29 offers. Composed from it, every thin offer's meta
 * description came out as its title plus one sentence repeated on every sibling
 * page. `description` is the only one of the three that is unique per offer.
 */
function plainDescription(html: string | null | undefined): string {
  return (html ?? '')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

/** Trimmed at a word boundary to the ~155 characters Google renders. */
function metaLength(text: string): string {
  return text.length <= 155 ? text : `${text.slice(0, 155).replace(/\s+\S*$/, '')}…`
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params
  try {
    const { data: offer } = await getSpecialOffer(slug)
    // This site's meta title / description, when the admin or the SEO seeder
    // set one (the API already resolves the site's own override over the
    // offer's default); otherwise the composed fallbacks below.
    const title = offer.meta_title?.trim() || offer.title
    /*
     * The written description first; the `bonuses` composition only as a
     * fallback for an offer nobody has written up yet — a content gap this file
     * cannot close, not something to paper over with longer boilerplate.
     */
    const prose = plainDescription(offer.description)
    const metaDescription = offer.meta_description?.trim() ?? ''
    const description = metaDescription !== ''
      ? metaLength(metaDescription)
      : prose !== ''
        ? metaLength(prose)
        : offer.bonuses
          ? `${offer.bonuses} — ${COPY.specialOffers.offerMetaSuffix}`
          : `${offer.title} — ${COPY.specialOffers.offerMetaSuffix}`
    return {
      title,
      description,
      alternates: { canonical: `/special-offers/${slug}` },
      openGraph: { type: 'article', url: `/special-offers/${slug}`, siteName: SITE_NAME, title, description, images: SHARE_IMAGES },
      // A hidden offer stays reachable by direct link so it can be reviewed,
      // but it must never enter the index. It is already absent from every
      // listing and from the sitemap; this stops a crawler that finds the URL
      // some other way (a shared link, a referrer) from indexing it.
      /*
       * TWO distinct gates.
       *
       * `!active` is the hard one: the offer is withdrawn, the page exists only
       * so an old link does not 404, and `follow: false` keeps it from passing
       * anything onward.
       *
       * `is_indexable` is the editorial one (SpecialOffer::isIndexable): true
       * unless an admin set noindex on this offer. Every other offer page is
       * indexed. `follow` stays true on a noindexed one: its casino and
       * category links are still worth following.
       *
       * The same flag filters the sitemap, so the two can never disagree.
       *
       * An EXPIRED offer joins the editorial gate, as on winpalack: it is
       * already gone from every listing, and left `index` it stayed in search
       * as a bonus nobody can claim. `follow` stays: the casino is still worth
       * a link.
       */
      ...(!offer.active
        ? { robots: { index: false, follow: false } }
        : offer.is_indexable === false || offer.terms?.expired === true
          ? { robots: { index: false, follow: true } }
          : {}),
    }
  } catch {
    return { title: COPY.errors.notFound }
  }
}

export default async function SpecialOfferDetailPage({ params }: Props) {
  const { slug } = await params

  let offer
  try {
    offer = (await getSpecialOffer(slug)).data
  } catch {
    notFound()
  }

  const banner = resolveImageUrl(offer.banner_image ?? offer.image_path)
  // EVERY bonus type carries a Claim. It used to be the Special Offers type
  // alone, which meant a Free Spins or Cashback bonus with a perfectly good
  // link rendered no way to take it. Where the button GOES is decided below:
  // the offer's own link when it has one, else the offer's page, where the
  // terms and the operator are.
  const claimable = true

  /** Both CTAs render, so the pair can be sized as one. See the row below. */
  const pairedCtas = !offer.terms?.expired && claimable && !!offer.affiliate_url && !!offer.casino
  // The eyebrow over the title: the bonus type and whose offer it is.
  const kicker = [offer.bonus_category_name, offer.casino?.name].filter(Boolean).join(' · ')
  const pageUrl = `${SITE_URL}/special-offers/${slug}`
  const breadcrumb = buildBreadcrumbSchema(
    [
      { name: 'Home', url: SITE_URL },
      { name: 'Special Offers', url: `${SITE_URL}/special-offers` },
      { name: offer.title, url: pageUrl },
    ],
    pageUrl,
  )
  /*
   * `Offer`, and deliberately NOT `SpecialAnnouncement`.
   *
   * SpecialAnnouncement is scoped to public-health and emergency notices;
   * applying it to a casino bonus is schema misuse that risks a manual action
   * rather than a rich result. `Offer` is the type that describes a promotion.
   *
   * ONLY FIELDS WE ACTUALLY HOLD. No `price`, no `priceCurrency`, no
   * `availabilityEnds` — this API exposes none of them, and an Offer carrying an
   * invented figure is worse than no Offer at all. `bonuses` gets no property of
   * its own either: it reads like "100% up to €500", and the Offer properties
   * that take a figure expect a number or a PriceSpecification, not a sentence.
   */
  const offerProse = plainDescription(offer.description)
  const offerSchema = {
    '@context': 'https://schema.org',
    '@type': 'Offer',
    name: offer.title,
    url: pageUrl,
    ...(offerProse !== ''
      ? { description: offerProse }
      : offer.bonuses
        ? { description: offer.bonuses }
        : {}),
    ...(offer.casino?.name
      ? { offeredBy: { '@type': 'Organization', name: offer.casino.name } }
      : {}),
    ...(offer.bonus_category_name ? { category: offer.bonus_category_name } : {}),
  }

  const graph = [
    buildWebPageSchema({
      name: offer.title,
      url: pageUrl,
      // The prose, not the shared `bonuses` line that is identical network-wide.
      description: offerProse !== '' ? offerProse : (offer.bonuses ?? undefined),
      breadcrumbId: breadcrumbIdFor(pageUrl),
      dateModified: offer.updated_at,
    }),
    breadcrumb,
    offerSchema,
  ]

  return (
    <>
      {/* Records this visit, but only if the visitor accepted in the
          cookie banner. Renders nothing and never blocks the page. */}
      <OfferVisitTracker specialOfferId={offer.id} />

      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(graph) }} />

      <main className="pb-4">
        <div className="mx-auto max-w-[1200px] px-4">
          <nav className="flex flex-wrap gap-x-2 pt-[22px] text-[13px] text-muted" aria-label="Breadcrumb">
            <Link href="/" className="-mx-1 -my-3 inline-block px-1 py-3 transition-colors hover:text-brand-dark">
              Home
            </Link>
            /
            <Link
              href="/special-offers"
              className="-mx-1 -my-3 inline-block px-1 py-3 transition-colors hover:text-brand-dark"
            >
              {COPY.nav.specialOffers}
            </Link>
            /
            <span className="font-semibold text-ink [overflow-wrap:anywhere]">{offer.title}</span>
          </nav>

          {/* The banner as on winpalack: the artwork whole in a 16:6 frame,
              straight under the breadcrumb. Nothing at all without artwork. */}
          {banner && (
            <div className="relative mt-5 aspect-[16/6] overflow-hidden rounded-2xl">
              <Image
                src={banner}
                alt={offer.title}
                fill
                sizes="(max-width: 1232px) 100vw, 1200px"
                preload
                fetchPriority="high"
                className="object-contain object-center"
              />
            </div>
          )}

          {/* CLAIM FIRST, straight under the artwork and ABOVE the card
              (2026-12-16). Inside the card the navy rating bar is the first
              thing a reader meets, which put 185px between the image and the
              button on a phone; the owner asked for the button immediately
              under the image. The card keeps the rating bar, the type, the
              title and the amount, in that order. */}
          {/* TWO BUTTONS, ONE WIDTH on a desktop (2026-12-18). They sat side
              by side with `w-auto` each, so each was sized by its own label and
              Claim rendered as a stub beside a much wider "Read the full
              review" — what the owner reported.

              A grid, not flex: flex has no way to say "equal main-axis sizes"
              (`items-stretch` is the CROSS axis, and `flex-1` would blow the
              pair out to the full card width). `auto-cols-fr` makes every
              column the same and `sm:w-fit` stops the row spanning the card,
              so together they resolve each column to the WIDEST button and no
              further.

              Only when both buttons actually render: an expired offer puts a
              paragraph where Claim goes, and equal columns would stretch "Read
              the full review" to the width of that sentence. */}
          {(offer.terms?.expired || (claimable && offer.affiliate_url) || offer.casino) && (
            <div className={`mt-5 gap-3 ${pairedCtas ? 'grid sm:w-fit sm:grid-flow-col sm:auto-cols-fr sm:items-center' : 'flex flex-col items-stretch sm:flex-row sm:items-center'}`}>
              {/* An EXPIRED offer keeps its page — the URL stays valid and the
                  terms stay readable — but it must never be presented as
                  claimable. The CTA is replaced with a plain statement rather
                  than removed silently, so a visitor who followed an old link
                  understands why there is nothing to press. */}
              {offer.terms?.expired ? (
                <p className="rounded-xl border border-line bg-surface px-4 py-3.5 text-sm font-semibold text-ink-soft">
                  This offer ended
                  {offer.terms.expires_at ? (
                    <> on <time dateTime={offer.terms.expires_at}>{offer.terms.expires_at}</time></>
                  ) : null}
                  . It is no longer available to claim.{' '}
                  <Link href="/special-offers" className="underline underline-offset-2 hover:text-brand-dark">
                    See current offers
                  </Link>
                </p>
              ) : (
                // Claim shows whenever the offer HAS a link, whatever bonus type it is filed
                // under. It used to be the Special Offers type alone, which meant a Free
                // Spins or Cashback bonus with a perfectly good link rendered no way to
                // take it.
                claimable && offer.affiliate_url && (
                  <a
                    href={offer.affiliate_url}
                    target="_blank"
                    rel="nofollow sponsored noopener"
                    className="btn-r min-h-12 px-[22px] text-[15px]"
                  >
                    {COPY.specialOffers.claim}
                  </a>
                )
              )}

              {offer.casino && (
                <Link href={`/casinos/${offer.casino.slug}`} className="btn-n min-h-12 px-[22px] text-[15px]">
                  Read the full review<span className="sr-only"> of {offer.casino.name}</span> <span aria-hidden>→</span>
                </Link>
              )}
            </div>
          )}

          {/* The offer panel — the mockup's `.side`: the offer rating on a navy
              bar, then the type and casino, the title, the stars, who offers
              it and the amount, in one column. */}
          <header className="mt-5 overflow-hidden rounded-2xl border-[1.5px] border-line bg-paper">
            <div className="flex items-center justify-between gap-3 bg-navy px-5 py-3.5 text-white">
              <span className="text-[11px] font-bold uppercase tracking-[0.1em] text-night-ink">Offer rating</span>
              <span className="cond-75 rounded-md border border-night-line bg-plate px-3 py-0.5 font-display text-[30px] font-black tabular-nums text-score">
                {offer.rating.toFixed(1)}
              </span>
            </div>
            <div className="flex flex-col gap-5 p-5">
              <div className="flex min-w-0 flex-col gap-3">
                {kicker && <p className="lab [overflow-wrap:anywhere]">{kicker}</p>}
                <h1 className="font-display text-[clamp(26px,8vw,28px)] font-black leading-[1.05] text-ink [font-stretch:85%] [overflow-wrap:anywhere] sm:text-[clamp(28px,3.2vw,40px)]">
                  {offer.title}
                </h1>
                <div className="flex flex-wrap items-center gap-2 text-sm font-semibold text-ink-soft">
                  <span className="text-[15px] leading-none tracking-[1px] text-gold" role="img" aria-label={`${offer.rating} out of 5`}>
                    {'★'.repeat(offer.rating)}
                    <span className="text-star-empty" aria-hidden>
                      {'★'.repeat(5 - offer.rating)}
                    </span>
                  </span>
                  {offer.casino && (
                    <span>
                      Offer by{' '}
                      <Link
                        href={`/casinos/${offer.casino.slug}`}
                        className="-my-3 inline-block py-3 font-bold text-brand-dark underline underline-offset-2 hover:text-ink"
                      >
                        {offer.casino.name}
                      </Link>
                    </span>
                  )}
                </div>
              </div>

              {offer.bonuses && (
                <p className="font-display text-[21px] font-bold leading-[1.25] text-brand-dark [overflow-wrap:anywhere]">{offer.bonuses}</p>
              )}
            </div>
          </header>

          {/* The terms, straight under the panel, so the wagering requirement
              is read before the sales copy. */}
          {offer.terms && (
            <div className="mt-4">
              <BonusTerms terms={offer.terms} />
            </div>
          )}

          {offer.description && (
            <section className="mt-11" aria-labelledby="about-offer">
              <h2 id="about-offer" className="cond-75 font-display text-[clamp(28px,8vw,32px)] font-black leading-none text-ink sm:text-[clamp(32px,3.4vw,42px)]">
                About this offer
              </h2>
              <div
                className="prose mt-4 max-w-[72ch] prose-p:text-[17px] prose-p:leading-[1.8]"
                dangerouslySetInnerHTML={{ __html: offer.description }}
              />
            </section>
          )}

          {/* The 18+ / T&Cs line CLOSES the page (moved here 2026-12-16).
              It used to sit under the Claim button, inside the offer card; the
              owner asked for it at the foot of the page. Same words, same link,
              still in the indexed HTML — only the position moved. */}
          <p className="mt-12 text-xs text-muted">
            18+. T&amp;Cs apply — read the full conditions on the operator&apos;s own site before
            depositing.{' '}
            <Link href="/responsible-gambling" className="underline underline-offset-2 hover:text-brand-dark">
              Play responsibly
            </Link>
            .
          </p>
        </div>
      </main>
    </>
  )
}
