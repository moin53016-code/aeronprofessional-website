import { connection } from 'next/server';

import {
  getPublicData,
} from '@/lib/storefront-data';

import StorefrontClient from './storefront-client';

// ==========================================
// WEBSITE UNAVAILABLE SCREEN
// ==========================================

function WebsiteUnavailable() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[#faf9f6] px-5 py-12">

      <div className="w-full max-w-lg text-center">

        <div className="mb-10">

          <p className="text-3xl font-bold tracking-[0.22em] text-gray-900 sm:text-5xl">
            AERON
          </p>

          <p className="mt-2 text-[10px] font-semibold tracking-[0.4em] text-[#977447] sm:text-xs">
            PROFESSIONAL
          </p>

        </div>

        <div className="mx-auto mb-8 h-px w-16 bg-[#977447]" />

        <h1 className="text-2xl font-semibold text-gray-900 sm:text-3xl">
          Temporarily Unavailable
        </h1>

        <p className="mx-auto mt-4 max-w-sm text-sm leading-7 text-gray-500">
          Our website is experiencing a temporary
          technical issue. Please try again shortly.
        </p>

        <form
          action="/"
          method="GET"
          className="mt-8"
        >

          <button
            type="submit"
            className="inline-flex min-h-12 items-center justify-center bg-black px-10 py-4 text-xs font-semibold tracking-[0.18em] text-white transition-colors hover:bg-gray-800"
          >
            TRY AGAIN
          </button>

        </form>

        <p className="mt-12 text-[10px] uppercase tracking-widest text-gray-400">
          AERON PROFESSIONAL
        </p>

      </div>

    </main>
  );
}

// ==========================================
// PUBLIC WEBSITE
// ==========================================

export default async function Home() {
  // RENDER WHEN AN ACTUAL REQUEST ARRIVES
  // WITHOUT DISABLING THE EXPLICIT DATA CACHE

  await connection();

  try {
    const data = await getPublicData();

    return (
      <StorefrontClient
        products={data.products}
        categories={data.categories}
        promoSlides={data.promoSlides}
        settings={data.settings}
        faqs={data.faqs}
      />
    );

  } catch {
    console.error(
      '[STOREFRONT] Unable to load public website data.'
    );

    return <WebsiteUnavailable />;
  }
}