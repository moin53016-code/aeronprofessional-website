'use client';

import React from 'react';

import Link from 'next/link';

import {
  ArrowUpRight,
} from 'lucide-react';

import type { Product } from '@/types';

import {
  fmt,
  calcDiscountPercent,
} from '@/utils/format';

import {
  getProductPath,
} from '@/lib/product-path';

interface ProductCardProps {
  product: Product;

  onSelect: (product: Product) => void;

  onWhereToBuy: (product: Product) => void;
}

export const ProductCard: React.FC<
  ProductCardProps
> = ({
  product,
  onSelect,
  onWhereToBuy,
}) => {
  const discountPercent =
    calcDiscountPercent(
      product.price,
      product.originalPrice ?? 0
    );

  const isSoldOut =
    product.status === 'SOLD_OUT';

  const productPath =
    getProductPath(product.slug);

  return (
    <article className="product-card group bg-white">

      {/* PRODUCT IMAGE */}

      <button
        type="button"
        aria-label={`View ${product.name}`}
        onClick={() => onSelect(product)}
        className="card-image relative block aspect-[4/4.4] w-full cursor-pointer bg-white"
      >

        <div className="absolute inset-0 flex items-center justify-center p-4 sm:p-5 md:p-6">

          {product.image ? (

            <img
              src={product.image}
              alt={product.name}
              loading="lazy"
              decoding="async"
              className="block !h-full !w-full !object-contain !object-center"
              style={{
                maxWidth: '100%',
                maxHeight: '100%',
                objectFit: 'contain',
                objectPosition: 'center',
              }}
            />

          ) : (

            <div className="flex h-full w-full items-center justify-center bg-[#f6f4ef]">
              <span className="text-xs text-gray-400">
                No image available
              </span>
            </div>

          )}

        </div>

        {/* PRODUCT BADGE */}

        {product.badge && (
          <span className="absolute left-3 top-3 z-10 bg-[#191919] px-3 py-2 text-[9px] tracking-[.16em] text-white">
            {product.badge}
          </span>
        )}

        {/* SOLD OUT OVERLAY */}

        {isSoldOut && (
          <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/40">
            <span className="bg-white px-4 py-2 text-[9px] font-bold tracking-[.16em] text-black">
              SOLD OUT
            </span>
          </div>
        )}

      </button>

      {/* PRODUCT INFORMATION */}

      <div className="p-4">

        <p className="tag mb-2">
          {product.category}
        </p>

        {/* KEEP EXISTING QUICK VIEW MODAL */}

        <button
          type="button"
          onClick={() => onSelect(product)}
          className="min-h-[40px] text-left text-sm font-semibold hover:text-[#987345]"
        >
          {product.name}
        </button>

        {/* PRICING */}

        <div className="mt-2 flex flex-wrap items-center gap-2">

          <b>{fmt(product.price)}</b>

          {product.originalPrice !== undefined &&
            product.originalPrice > product.price && (
              <>

                <s className="text-xs text-gray-400">
                  {fmt(product.originalPrice)}
                </s>

                {discountPercent > 0 && (
                  <span className="text-[10px] text-green-700">
                    {discountPercent}% OFF
                  </span>
                )}

              </>
            )}

        </div>

        {/* CRAWLABLE PRODUCT PAGE LINK */}

        <Link
          href={productPath}
          prefetch={false}
          aria-label={`View full details of ${product.name}`}
          className="mt-3 inline-flex items-center gap-1 text-[11px] font-medium text-[#987345] underline-offset-4 hover:underline"
        >
          View product details

          <ArrowUpRight size={12} />

        </Link>

        {/* EXISTING WHERE TO BUY BUTTON */}

        <div className="mt-4 flex justify-center">

          <button
            type="button"
            onClick={() =>
              !isSoldOut &&
              onWhereToBuy(product)
            }
            disabled={isSoldOut}
            className={`w-full py-3 text-center text-[11px] font-bold tracking-wider transition ${
              isSoldOut
                ? 'cursor-not-allowed bg-gray-200 text-gray-400'
                : 'bg-black text-white hover:bg-[#9b784c]'
            }`}
          >
            {isSoldOut
              ? 'SOLD OUT'
              : 'WHERE TO BUY'}
          </button>

        </div>

      </div>

    </article>
  );
};