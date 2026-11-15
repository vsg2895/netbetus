type Item = { readonly question: string; readonly answer: string }

/**
 * The home FAQ, from sites/netbetus-redesign.html (`.faq`): questions under a
 * heavy navy rule, each opening on a plus in a grey tile that turns into a
 * minus on red (globals.css). The first is open.
 *
 * Native `<details>`, no client state: every answer is in the server HTML,
 * open or closed — which the FAQPage schema built from the same array needs.
 */
export default function FaqAccordion({ items }: { items: readonly Item[] }) {
  return (
    <div className="faq border-t-[3px] border-navy">
      {items.map((item, i) => (
        <details key={item.question} open={i === 0} className="border-b-[1.5px] border-line">
          <summary className="grid min-h-16 cursor-pointer grid-cols-[minmax(0,1fr)_32px] items-center gap-3 py-5">
            <h3 className="font-display text-[17px] font-bold leading-[1.3] text-ink sm:text-[19px]">{item.question}</h3>
            <span aria-hidden className="faq-pm relative h-8 w-8 rounded-lg" />
          </summary>
          <p className="mb-5 text-base leading-[1.75] text-ink-soft">{item.answer}</p>
        </details>
      ))}
    </div>
  )
}
