import type { SpecialOfferTerms, SpecialOfferPageCopy } from '@shared/types/specialOffer'

/**
 * The terms a player needs before depositing, as labelled figures.
 *
 * A Server Component — pure rendering of already-fetched data, and it is
 * exactly the kind of content that must be in the initial HTML.
 *
 * Every row is conditional. An offer with no confirmed terms renders nothing at
 * all rather than a row of dashes: blanks in a table of figures read as zeros,
 * and "min deposit: —" is worse than no answer, because it looks like one.
 *
 * The full-terms link is rendered HERE, next to the numbers, rather than in a
 * footnote. That is a compliance choice, not a layout one — a wagering
 * requirement stated without a route to the operator's own terms is the pattern
 * regulators object to.
 *
 * Styled as the mockup's facts box (`.facts` / `.gl` in
 * sites/netbetus-redesign.html): a navy head over a row of figure tiles. The
 * figures are the whole reason the page exists, so they get the panel rather
 * than a line of fine print.
 */
export default function BonusTerms(
  { terms, copy }: { terms: SpecialOfferTerms; copy?: SpecialOfferPageCopy },
) {
  const rows: Array<[string, string]> = []

  const push = (label: string, value: string | null) => {
    const trimmed = (value ?? '').trim()
    if (trimmed !== '') rows.push([label, trimmed])
  }

  // `copy` is OPTIONAL: this component also renders on casino pages, which
  // never fetch an offer's copy. Those keep the shipped labels.
  push(copy?.terms_label_wagering ?? 'Wagering', terms.wagering_requirement)
  push(copy?.terms_label_min_deposit ?? 'Min deposit', terms.min_deposit)
  push(copy?.terms_label_max_cashout ?? 'Max cashout', terms.max_cashout)
  push(copy?.terms_label_bonus_code ?? 'Bonus code', terms.bonus_code)

  // An ended offer's date is stated by the page itself (the expired notice),
  // so here it only counts while the offer is still live.
  const showsEnd = Boolean(terms.expires_at) && !terms.expired
  if (rows.length === 0 && !terms.terms_url && !showsEnd) return null

  return (
    <section
      className="overflow-hidden rounded-[14px] border-[1.5px] border-line bg-paper"
      aria-labelledby="bonus-terms"
    >
      <h2 id="bonus-terms" className="cond-75 bg-navy px-[18px] py-3 font-display text-[19px] font-extrabold tracking-[0.03em] text-white">
        Before you claim
      </h2>

      {rows.length > 0 && (
        <dl className="grid grid-cols-[repeat(auto-fit,minmax(min(10rem,100%),1fr))] gap-3 p-4">
          {rows.map(([label, value]) => (
            <div key={label} className="rounded-xl border-[1.5px] border-line bg-cream px-[18px] py-4">
              <dt className="cond-80 font-display text-xs font-extrabold tracking-[0.1em] text-muted">{label}</dt>
              {/* Tabular figures so the numbers line up between one offer and
                  the next and can be compared down a page rather than read one
                  at a time. */}
              <dd className="mt-1.5 font-display text-[19px] font-bold leading-[1.25] tabular-nums text-ink [overflow-wrap:anywhere]">{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {(terms.terms_url || showsEnd) && (
        <div className={`flex flex-wrap items-center gap-x-5 gap-y-1 px-[18px] pb-3 text-[13.5px] ${rows.length > 0 ? '' : 'pt-3'}`}>
          {showsEnd && terms.expires_at && (
            <span className="text-muted">
              Offer ends{' '}
              <time dateTime={terms.expires_at} className="font-semibold text-ink">
                {new Date(terms.expires_at).toLocaleDateString('en-GB', {
                  day: 'numeric',
                  month: 'long',
                  year: 'numeric',
                })}
              </time>
            </span>
          )}
          {terms.terms_url && (
            <a
              href={terms.terms_url}
              target="_blank"
              rel="nofollow sponsored noopener"
              className="inline-flex min-h-11 items-center font-bold text-brand-dark underline underline-offset-4 transition-colors hover:text-ink"
            >
              T&amp;Cs apply — read the full terms
            </a>
          )}
        </div>
      )}
    </section>
  )
}
