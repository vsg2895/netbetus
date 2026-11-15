import type { Metadata } from 'next'
import Link from 'next/link'
import { resolveImageUrl } from '@/lib/images'
import { evenColumns, SM_COLS, WIDE_COLS } from '@/lib/grid'
import { getCategories } from '@/lib/api'
import {
  buildBreadcrumbSchema,
  buildItemListSchema,
  buildWebPageSchema,
  breadcrumbIdFor,
  jsonLdScript,
  SHARE_IMAGES,
} from '@/lib/seo'
import { COPY } from '@/constants/copy'
import { SITE_URL } from '@/lib/config'

const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME ?? ''

export async function generateMetadata(): Promise<Metadata> {
  return {
    title: COPY.categories.pageTitle,
    description: COPY.categories.pageDescription,
    alternates: { canonical: `/categories` },
    openGraph: { type: 'website', url: `/categories`, siteName: SITE_NAME, title: COPY.categories.pageTitle, description: COPY.categories.pageDescription, images: SHARE_IMAGES },
  }
}

export default async function CategoriesPage() {
  const res = await getCategories()
  const categories = res.data

  const pageUrl = `${SITE_URL}/categories`
  // A WebPage node anchors the page into the site graph; the breadcrumb gives
  // it a place in the hierarchy; the ItemList describes what the page actually
  // is — an enumeration of the categories rendered below. Without the list the
  // page declared itself as generic prose while visibly being an index.
  const graph = [
    buildWebPageSchema({
      name: COPY.categories.pageTitle,
      url: pageUrl,
      description: COPY.categories.pageDescription,
      breadcrumbId: breadcrumbIdFor(pageUrl),
    }),
    buildBreadcrumbSchema(
      [
        { name: 'Home', url: SITE_URL },
        { name: COPY.nav.categories, url: pageUrl },
      ],
      pageUrl,
    ),
    buildItemListSchema(
      COPY.categories.pageTitle,
      pageUrl,
      categories.map((c, i) => ({
        position: i + 1,
        name: c.name,
        url: `${SITE_URL}/categories/${c.slug}`,
      })),
    ),
  ]

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLdScript(graph) }} />
      <main className="pb-12 pt-6 sm:pb-16 sm:pt-10">
      <div className="mx-auto max-w-[1200px] px-4">
        <header className="mb-4 sm:mb-8">
          <h1 className="cond font-display text-[clamp(34px,11vw,44px)] font-black leading-[0.92] text-ink [overflow-wrap:break-word] sm:text-[clamp(44px,6vw,76px)]">{COPY.categories.pageTitle}</h1>
          <p className="mt-1 max-w-[680px] text-[15px] text-ink-soft sm:mt-2 sm:text-[17px]">{COPY.categories.pageDescription}</p>
        </header>
        {categories.length === 0 ? (
          <p className="rounded-[14px] border border-dashed border-line-soft bg-paper p-10 text-center text-muted">{COPY.categories.noResults}</p>
        ) : (
          // Columns sized to the number of categories so no row ends in a
          // stray tile (lib/grid.ts): up to three on a tablet, five wide.
          <ul className={`grid auto-rows-fr grid-cols-2 gap-3 sm:gap-4 ${SM_COLS[evenColumns(categories.length, 3)]} ${WIDE_COLS[evenColumns(categories.length, 5)]}`}>
            {categories.map((c) => (
              <li key={c.id}>
                <Link href={`/categories/${c.slug}`} className="flex h-full min-h-16 items-center justify-center rounded-[14px] border-[1.5px] border-line bg-paper p-4 text-center font-semibold text-ink transition-colors hover:border-navy hover:text-brand-dark sm:p-6">
                  {/* Icon beside the name, as on the chips and in the Casinos menu —
                      above it on a phone, where two-up tiles are too narrow
                      for both on one line. */}
                  <span className="inline-flex flex-col items-center justify-center gap-2 sm:flex-row">
                    {c.logo_path && (
                      <img src={resolveImageUrl(c.logo_path)!} alt="" width={20} height={20} className="h-5 w-5 shrink-0" />
                    )}
                    <span className="[overflow-wrap:anywhere]">{c.name}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>
      </main>
    </>
  )
}
