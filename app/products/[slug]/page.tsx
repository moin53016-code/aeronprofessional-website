import type { Metadata } from 'next';

import Link from 'next/link';

import { connection } from 'next/server';

import { notFound } from 'next/navigation';

import {
  ArrowLeft,
  ArrowUpRight,
  ShoppingBag,
} from 'lucide-react';

import {
  SITE_URL,
  DEFAULT_BRAND,
  IS_PREVIEW,
  cleanSeoText,
  getAbsoluteUrl,
  getSocialImage,
  getSeoPublicData,
} from '@/lib/seo';

import { getProductPath } from '@/lib/product-path';

import { fmt } from '@/utils/format';

// ==========================================
// ROUTE TYPES
// ==========================================

interface ProductPageProps {
  params: Promise<{
    slug: string;
  }>;
}

// ==========================================
// LOAD PUBLIC PRODUCT
// ==========================================

async function loadProduct(slug: string) {
  const data = await getSeoPublicData();

  const product = data.products.find(
    (item) => item.slug === slug
  );

  if (!product) {
    notFound();
  }

  return {
    product,
    settings: data.settings,
  };
}

// ==========================================
// PRODUCT SEO METADATA
// ==========================================

export async function generateMetadata({
  params,
}: ProductPageProps): Promise<Metadata> {
  const { slug } = await params;

  const { product, settings } =
    await loadProduct(slug);

  const brand =
    cleanSeoText(settings.brandName, 100) ||
    DEFAULT_BRAND;

  const title =
    cleanSeoText(
      `${product.name} | ${brand}`,
      110
    );

  const description =
    cleanSeoText(
      product.shortDescription ||
      product.description ||
      `Explore ${product.name} from ${brand}.`,
      160
    );

  const canonical = getAbsoluteUrl(
    getProductPath(product.slug)
  );

  const image =
    getSocialImage(product.image);

  return {
    metadataBase: new URL(SITE_URL),

    title: {
      absolute: title,
    },

    description,

    alternates: {
      canonical,
    },

    robots: {
      index: !IS_PREVIEW,
      follow: !IS_PREVIEW,
    },

    openGraph: {
      type: 'website',
      locale: 'en_IN',
      url: canonical,
      siteName: brand,
      title,
      description,

      images: [{
        url: image,
        alt: product.name,
      }],
    },

    twitter: {
      card: 'summary_large_image',
      title,
      description,
      images: [image],
    },
  };
}

// ==========================================
// PUBLIC PRODUCT DETAIL PAGE
// ==========================================

export default async function ProductPage({
  params,
}: ProductPageProps) {
  await connection();

  const { slug } = await params;

  const { product, settings } =
    await loadProduct(slug);

  const isSoldOut =
    product.status === 'SOLD_OUT';

  const brand =
    settings.brandName?.trim() ||
    DEFAULT_BRAND;

  const images = [
    ...new Set([
      product.image,
      ...product.images,
    ].filter(Boolean)),
  ];

  return (
    <div className="min-h-screen bg-[#faf9f6] text-[#191919]">

      {/* HEADER */}

      <header className="border-b border-[#e6e0d8] bg-white">

        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-5 sm:px-8">

          <Link
            href="/"
            className="text-sm font-bold tracking-[0.15em] sm:text-base"
          >
            {brand}
          </Link>

          <Link
            href="/"
            className="flex shrink-0 items-center gap-2 text-xs font-semibold text-[#987345] hover:text-black"
          >
            <ArrowLeft size={15} />
            BACK TO STORE
          </Link>

        </div>

      </header>

      {/* PRODUCT CONTENT */}

      <main className="mx-auto max-w-7xl px-4 py-8 sm:px-8 sm:py-12">

        {/* BREADCRUMB */}

        <nav
          aria-label="Breadcrumb"
          className="mb-7 flex flex-wrap items-center gap-2 text-xs text-gray-500"
        >
          <Link
            href="/"
            className="hover:text-black"
          >
            Home
          </Link>

          <span aria-hidden="true">/</span>

          {product.category && (
            <>
              <span>{product.category}</span>
              <span aria-hidden="true">/</span>
            </>
          )}

          <span
            aria-current="page"
            className="text-[#987345]"
          >
            {product.name}
          </span>
        </nav>

        <div className="grid min-w-0 gap-8 lg:grid-cols-2 lg:gap-14">

          {/* PRODUCT IMAGES */}

          <section className="min-w-0">

            <div className="relative aspect-square overflow-hidden border border-[#e6e0d8] bg-white">

              {product.image ? (
                <img
                  src={product.image}
                  alt={product.name}
                  loading="eager"
                  fetchPriority="high"
                  decoding="async"
                  className="h-full w-full object-contain p-6 sm:p-10"
                />
              ) : (
                <div className="flex h-full items-center justify-center text-sm text-gray-400">
                  No image available
                </div>
              )}

              {product.badge && (
                <span className="absolute left-4 top-4 bg-black px-3 py-2 text-[10px] font-semibold tracking-wider text-white">
                  {product.badge}
                </span>
              )}

            </div>

            {images.length > 1 && (
              <div className="mt-3 grid grid-cols-3 gap-3 sm:grid-cols-4">

                {images.slice(1).map((image, index) => (
                  <a
                    key={image}
                    href={image}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="aspect-square overflow-hidden border border-[#e6e0d8] bg-white"
                  >
                    <img
                      src={image}
                      alt={`${product.name} — View ${index + 2}`}
                      loading="lazy"
                      decoding="async"
                      className="h-full w-full object-contain p-2"
                    />
                  </a>
                ))}

              </div>
            )}

          </section>

          {/* PRODUCT INFORMATION */}

          <section className="min-w-0">

            <p className="text-xs font-bold uppercase tracking-[0.2em] text-[#987345]">
              {product.category || brand}
            </p>

            <h1 className="serif mt-4 break-words text-3xl leading-tight sm:text-4xl lg:text-5xl">
              {product.name}
            </h1>

            {/* PRICE */}

            <div className="mt-6 flex flex-wrap items-center gap-3">

              <strong className="text-2xl">
                {fmt(product.price)}
              </strong>

              {product.originalPrice !== undefined &&
                product.originalPrice > product.price && (
                  <s className="text-base text-gray-400">
                    {fmt(product.originalPrice)}
                  </s>
                )}

              {isSoldOut && (
                <span className="bg-gray-200 px-3 py-1 text-xs font-bold text-gray-600">
                  SOLD OUT
                </span>
              )}

            </div>

            {settings.priceDisclaimer && (
              <p className="mt-2 text-xs leading-6 text-gray-500">
                {settings.priceDisclaimer}
              </p>
            )}

            {/* DESCRIPTION */}

            {product.shortDescription && (
              <p className="mt-6 whitespace-pre-wrap break-words text-sm leading-7 text-gray-600">
                {product.shortDescription}
              </p>
            )}

            {product.description && (
              <div className="mt-7 border-t border-[#e6e0d8] pt-6">

                <h2 className="text-sm font-bold tracking-wider">
                  PRODUCT DESCRIPTION
                </h2>

                <p className="mt-3 whitespace-pre-wrap break-words text-sm leading-7 text-gray-600">
                  {product.description}
                </p>

              </div>
            )}

            {/* PRODUCT SPECIFICATIONS */}

            {product.specs.length > 0 && (
              <div className="mt-7 border-t border-[#e6e0d8] pt-6">

                <h2 className="text-sm font-bold tracking-wider">
                  SPECIFICATIONS
                </h2>

                <ul className="mt-4 divide-y divide-[#e6e0d8] border-y border-[#e6e0d8]">

                  {product.specs.map((spec, index) => (
                    <li
                      key={`${index}-${spec}`}
                      className="break-words py-3 text-sm leading-6 text-gray-600"
                    >
                      {spec}
                    </li>
                  ))}

                </ul>

              </div>
            )}

            {/* PRODUCT-SPECIFIC MARKETPLACE LINKS */}

            <div className="mt-8 border border-[#e6e0d8] bg-white p-5 sm:p-6">

              <div className="flex items-center gap-3">

                <ShoppingBag
                  size={21}
                  className="text-[#987345]"
                />

                <h2 className="text-sm font-bold tracking-wider">
                  WHERE TO BUY
                </h2>

              </div>

              {isSoldOut ? (

                <p className="mt-4 text-sm text-gray-500">
                  This product is currently sold out.
                </p>

              ) : product.marketplaceLinks.length === 0 ? (

                <p className="mt-4 text-sm leading-6 text-gray-500">
                  No marketplaces available right now.
                  Please check again later.
                </p>

              ) : (

                <div className="mt-5 space-y-3">

                  {product.marketplaceLinks.map((link) => (
                    <a
                      key={link.marketplaceId}
                      href={link.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group flex items-center justify-between gap-3 border border-[#e6e0d8] p-4 transition hover:border-[#987345]"
                    >

                      <div className="min-w-0">

                        <p className="break-words text-sm font-semibold">
                          {link.marketplaceName}
                        </p>

                        {link.badgeText && (
                          <p className="mt-1 text-[10px] font-semibold text-[#987345]">
                            {link.badgeText}
                          </p>
                        )}

                        {link.tagline && (
                          <p className="mt-1 break-words text-xs text-gray-500">
                            {link.tagline}
                          </p>
                        )}

                      </div>

                      <ArrowUpRight
                        size={19}
                        className="shrink-0 text-[#987345]"
                      />

                    </a>
                  ))}

                </div>

              )}

            </div>

          </section>

        </div>

      </main>

      {/* SIMPLE PRODUCT PAGE FOOTER */}

      <footer className="mt-10 border-t border-[#e6e0d8] px-4 py-7 text-center text-xs text-gray-500">

        <p>
          © {new Date().getFullYear()}{' '}
          {settings.copyrightText || brand}
        </p>

      </footer>

    </div>
  );
}