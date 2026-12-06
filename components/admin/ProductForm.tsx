'use client';

import {
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from 'react';

import { useRouter } from 'next/navigation';
import Link from 'next/link';

import {
  ArrowLeft,
  Plus,
  Trash2,
  Save,
  Loader2,
  AlertCircle,
  CheckCircle2,
  RefreshCw,
} from 'lucide-react';

import ProductImageInput from '@/components/admin/ProductImageInput';

// TYPES

interface Category {
  id: string;
  name: string;
  label: string;
}

interface ProductImage {
  id: string;
  url: string;
  altText?: string | null;
  isPrimary: boolean;
  displayOrder: number;
}

interface ProductSpec {
  id: string;
  label: string;
  value: string | null;
  displayOrder: number;
}

interface ProductData {
  id: string;
  name: string;
  slug: string;
  sku?: string | null;
  shortDescription?: string | null;
  description: string;
  priceInPaise: number;
  originalPriceInPaise?: number | null;
  status: string;
  isFeatured: boolean;
  isNew: boolean;
  displayOrder: number;
  badgeText?: string | null;
  primaryImageUrl?: string | null;
  updatedAt: Date | string;
  images: ProductImage[];
  specifications: ProductSpec[];

  categories: Array<{
    category: Category;
  }>;
}

interface ProductFormProps {
  product?: ProductData;
  categories: Category[];
  marketplaces?: unknown[];
}

// STYLES

const fieldClass =
  'w-full rounded-md border border-gray-300 bg-white px-3 py-2.5 text-sm outline-none transition focus:border-black disabled:bg-gray-100';

const labelClass =
  'mb-2 block text-xs font-bold tracking-wider text-gray-600';

const sectionClass =
  'rounded-lg border border-gray-200 bg-white p-4 sm:p-5';

const MAX_PAISE = 2147483647;
const MAX_RUPEES = '21474836.47';

// VALIDATE MONEY WITHOUT SILENT ROUNDING

function parseMoney(
  value: string
): number | null {
  const clean = value.trim();

  if (!/^(?:\d+(?:\.\d{0,2})?|\.\d{1,2})$/.test(clean)) {
    return null;
  }

  const [whole, fraction = ''] = clean.split('.');

  const paise =
    Number(whole || '0') * 100 +
    Number(fraction.padEnd(2, '0'));

  if (
    !Number.isSafeInteger(paise) ||
    paise < 0 ||
    paise > MAX_PAISE
  ) {
    return null;
  }

  return paise;
}

function toRupees(paise: number): string {
  return String(paise / 100);
}

function calculateDiscount(
  price: string,
  originalPrice: string
): string {
  const selling = parseMoney(price);
  const mrp = parseMoney(originalPrice);

  if (
    selling === null ||
    mrp === null ||
    mrp <= 0 ||
    selling >= mrp
  ) {
    return '0';
  }

  return String(
    Math.round(
      ((mrp - selling) / mrp) * 10000
    ) / 100
  );
}

function generateSlug(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

function getPrimaryImage(
  product?: ProductData
): string {
  return (
    product?.primaryImageUrl ||
    product?.images.find((image) => image.isPrimary)?.url ||
    product?.images[0]?.url ||
    ''
  );
}

function getSpecifications(
  product?: ProductData
): string[] {
  return product?.specifications.map((spec) =>
    spec.value
      ? `${spec.label}: ${spec.value}`
      : spec.label
  ) ?? [''];
}

function formatPrice(
  paise: number
): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

// MAIN PRODUCT FORM

export default function ProductForm({
  product,
  categories,
}: ProductFormProps) {
  const router = useRouter();

  const isEdit = Boolean(product);

  const requestLock = useRef(false);

  // KEEP THE EXACT PRODUCT REVISION THAT WAS OPENED
  // DO NOT REPLACE IT AUTOMATICALLY ON ROUTER REFRESH

  const [savedProduct, setSavedProduct] =
    useState<ProductData | undefined>(product);

  const [refreshing, startTransition] =
    useTransition();

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');
  const [stale, setStale] = useState(false);

  const busy = loading || refreshing;

  const [name, setName] =
    useState(product?.name ?? '');

  const [slug, setSlug] =
    useState(product?.slug ?? '');

  const [sku, setSku] =
    useState(product?.sku ?? '');

  const [shortDesc, setShortDesc] =
    useState(product?.shortDescription ?? '');

  const [description, setDescription] =
    useState(product?.description ?? '');

  const [price, setPrice] = useState(
    product
      ? toRupees(product.priceInPaise)
      : ''
  );

  const [originalPrice, setOriginalPrice] =
    useState(
      product?.originalPriceInPaise != null
        ? toRupees(product.originalPriceInPaise)
        : ''
    );

  const [discountPercent, setDiscountPercent] =
    useState(
      calculateDiscount(
        product
          ? toRupees(product.priceInPaise)
          : '',

        product?.originalPriceInPaise != null
          ? toRupees(product.originalPriceInPaise)
          : ''
      )
    );

  const [status, setStatus] =
    useState(product?.status ?? 'DRAFT');

  const [isFeatured, setIsFeatured] =
    useState(product?.isFeatured ?? false);

  const [isNew, setIsNew] =
    useState(product?.isNew ?? false);

  const [displayOrder, setDisplayOrder] =
    useState(String(product?.displayOrder ?? 0));

  const [badgeText, setBadgeText] =
    useState(product?.badgeText ?? '');

  const [imageUrl, setImageUrl] =
    useState(getPrimaryImage(product));

  const [specs, setSpecs] =
    useState<string[]>(
      getSpecifications(product)
    );

  const [selectedCategories, setSelectedCategories] =
    useState<string[]>(
      product?.categories.map(
        (item) => item.category.id
      ) ?? []
    );

  // PRICING

  function handleOriginalPriceChange(
    value: string
  ) {
    setOriginalPrice(value);

    // KEEP THE EXISTING SELLING PRICE
    // WHEN MRP IS MODIFIED

    if (!price.trim() && parseMoney(value) !== null) {
      setPrice(value);
      setDiscountPercent('0');
    } else {
      setDiscountPercent(
        calculateDiscount(price, value)
      );
    }
  }

  function handlePriceChange(value: string) {
    setPrice(value);

    setDiscountPercent(
      calculateDiscount(value, originalPrice)
    );
  }

  function handleDiscountChange(value: string) {
    setDiscountPercent(value);

    if (!value.trim()) return;

    const discount = Number(value);
    const mrp = parseMoney(originalPrice);

    if (
      mrp === null ||
      mrp <= 0 ||
      !Number.isFinite(discount) ||
      discount < 0 ||
      discount > 100
    ) {
      return;
    }

    const sellingPaise = Math.round(
      mrp * (1 - discount / 100)
    );

    setPrice(toRupees(sellingPaise));
  }

  // SAVE PRODUCT

  async function handleSubmit(
    event: FormEvent,
    submitStatus?: string
  ) {
    event.preventDefault();

    if (
      busy ||
      stale ||
      requestLock.current
    ) {
      return;
    }

    setError('');
    setSuccess('');

    const finalSlug =
      slug.trim().toLowerCase() ||
      generateSlug(name);

    if (
      !name.trim() ||
      name.trim().length > 300
    ) {
      setError('Enter a valid product name.');
      return;
    }

    if (
      !finalSlug ||
      finalSlug.length > 200 ||
      !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(finalSlug)
    ) {
      setError('Enter a valid product slug.');
      return;
    }

    const sellingPaise = parseMoney(price);

    if (sellingPaise === null) {
      setError(
        'Enter a valid selling price with a maximum of two decimal places.'
      );
      return;
    }

    const mrpPaise = originalPrice.trim()
      ? parseMoney(originalPrice)
      : null;

    if (
      originalPrice.trim() &&
      (
        mrpPaise === null ||
        mrpPaise <= 0
      )
    ) {
      setError('Enter a valid MRP greater than zero.');
      return;
    }

    if (
      mrpPaise !== null &&
      sellingPaise > mrpPaise
    ) {
      setError('Selling price cannot exceed MRP.');
      return;
    }

    const discount = Number(discountPercent || '0');

    if (
      !Number.isFinite(discount) ||
      discount < 0 ||
      discount > 100
    ) {
      setError('Discount must be between 0% and 100%.');
      return;
    }

    if (discount > 0 && mrpPaise === null) {
      setError('Enter MRP before applying a discount.');
      return;
    }

    const order = Number(displayOrder);

    if (
      !displayOrder.trim() ||
      !Number.isInteger(order) ||
      order < 0 ||
      order > MAX_PAISE
    ) {
      setError('Display order must be a valid non-negative integer.');
      return;
    }

    const parsedSpecs = specs
      .map((spec, index) => {
        const [label, ...rest] = spec.split(':');

        return {
          label: label.trim(),
          value: rest.join(':').trim() || null,
          displayOrder: index,
        };
      })
      .filter((spec) => spec.label.length > 0);

    if (
      parsedSpecs.length > 100 ||
      parsedSpecs.some(
        (spec) =>
          spec.label.length > 200 ||
          (spec.value?.length ?? 0) > 2000
      )
    ) {
      setError('One or more specifications exceed the allowed limits.');
      return;
    }

    const categoryIds = [
      ...new Set(selectedCategories),
    ];

    if (
      categoryIds.length > 100 ||
      categoryIds.some(
        (id) =>
          !categories.some(
            (category) => category.id === id
          )
      )
    ) {
      setError('One or more selected categories are invalid.');
      return;
    }

    // PRESERVE EXISTING GALLERY IF IMAGE IS UNCHANGED

    const oldPrimary = getPrimaryImage(savedProduct);

    const newPrimary = imageUrl.trim();

    const imageChanged =
      !savedProduct ||
      newPrimary !== oldPrimary;

    // PRESERVE ADDITIONAL GALLERY IMAGES

    const remainingImages = (
      savedProduct?.images ?? []
    ).filter(
      (image) =>
        image.url !== oldPrimary &&
        image.url !== newPrimary
    );

    const imageCandidates = [
      ...(newPrimary
        ? [{
            url: newPrimary,
            altText: name.trim(),
          }]
        : []),

      ...remainingImages.map((image) => ({
        url: image.url,
        altText: image.altText ?? null,
      })),
    ];

    const images = [
      ...new Map(
        imageCandidates.map(
          (image) => [image.url, image]
        )
      ).values(),
    ].map((image, index) => ({
      ...image,
      displayOrder: index,
      isPrimary: index === 0,
    }));

    const specsChanged =
      !savedProduct ||
      JSON.stringify(specs) !==
        JSON.stringify(
          getSpecifications(savedProduct)
        );

    const body = {
      name: name.trim(),
      slug: finalSlug,
      sku: sku.trim() || null,

      shortDescription:
        shortDesc.trim() || null,

      description,

      priceInPaise: sellingPaise,

      originalPriceInPaise: mrpPaise,

      status: submitStatus || status,

      isFeatured,

      isNew,

      displayOrder: order,

      badgeText: badgeText.trim() || null,

      categoryIds,

      ...(specsChanged
        ? { specifications: parsedSpecs }
        : {}),

      ...(imageChanged
        ? {
            primaryImageUrl: images[0]?.url ?? null,
            images,
          }
        : {}),

      ...(savedProduct
        ? {
            expectedUpdatedAt: new Date(
              savedProduct.updatedAt
            ).toISOString(),
          }
        : {}),
    };

    requestLock.current = true;

    setLoading(true);

    try {
      const endpoint = isEdit
        ? `/api/admin/products/${encodeURIComponent(product!.id)}`
        : '/api/admin/products';

      const response = await fetch(endpoint, {
        method: isEdit ? 'PUT' : 'POST',

        credentials: 'same-origin',

        cache: 'no-store',

        headers: {
          'Content-Type': 'application/json',
        },

        body: JSON.stringify(body),
      });

      const result = await response
        .json()
        .catch(() => null);

      if (response.status === 401) {
        throw new Error(
          'Your session has expired. Please log in again.'
        );
      }

      if (response.status === 403) {
        throw new Error(
          'Permission denied or invalid request origin.'
        );
      }

      if (
        response.status === 409 &&
        typeof result?.error === 'string' &&
        result.error.includes('after you opened it')
      ) {
        setStale(true);
      }

      if (
        !response.ok ||
        !result?.success ||
        !result.product
      ) {
        throw new Error(
          result?.error ||
            'Failed to save product.'
        );
      }

      const updated: ProductData = result.product;

      setSuccess('Product saved successfully.');

      // UPDATE THE LOCAL REVISION ONLY
      // AFTER SUCCESSFUL DATABASE SAVE

      setSavedProduct(updated);

      setStatus(updated.status);

      setSlug(updated.slug);

      setImageUrl(getPrimaryImage(updated));

      setSpecs(getSpecifications(updated));

      setPrice(
        toRupees(updated.priceInPaise)
      );

      setOriginalPrice(
        updated.originalPriceInPaise != null
          ? toRupees(updated.originalPriceInPaise)
          : ''
      );

      setDiscountPercent(
        calculateDiscount(
          toRupees(updated.priceInPaise),
          updated.originalPriceInPaise != null
            ? toRupees(updated.originalPriceInPaise)
            : ''
        )
      );

      startTransition(() => {
        if (!isEdit) {
          router.replace(
            `/admin/products/${encodeURIComponent(updated.id)}/edit`
          );
        } else {
          router.refresh();
        }
      });

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save product.'
      );
    } finally {
      requestLock.current = false;
      setLoading(false);
    }
  }

  const sellingPaise = parseMoney(price);

  const originalPaise = parseMoney(originalPrice);

  // RENDER PRODUCT FORM

  return (
    <form onSubmit={handleSubmit}>

      <div className="mb-6">
        <Link
          href="/admin/products"
          className="flex items-center gap-2 text-sm text-gray-500 hover:text-black"
        >
          <ArrowLeft size={16} />
          Back to Products
        </Link>
      </div>

      {error && (
        <div
          role="alert"
          className="mb-4 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <div className="flex items-start gap-2">
            <AlertCircle
              size={18}
              className="shrink-0"
            />
            <p>{error}</p>
          </div>

          {stale && (
            <button
              type="button"
              onClick={() => {
                if (
                  window.confirm(
                    'Reload the latest product? Unsaved changes will be lost.'
                  )
                ) {
                  window.location.reload();
                }
              }}
              className="mt-3 inline-flex items-center gap-2 rounded-md bg-black px-4 py-2 text-xs font-semibold text-white"
            >
              <RefreshCw size={15} />
              RELOAD LATEST PRODUCT
            </button>
          )}
        </div>
      )}

      {success && (
        <div
          role="status"
          className="mb-4 flex items-center gap-2 rounded-md border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >
          <CheckCircle2 size={18} />
          {success}
        </div>
      )}

      <fieldset
        disabled={busy}
        className="min-w-0"
      >

        <div className="grid min-w-0 gap-6 lg:grid-cols-3">

          <div className="min-w-0 space-y-6 lg:col-span-2">

            {/* PRODUCT INFORMATION */}

            <section className={sectionClass}>
              <h2 className="mb-4 font-semibold">
                Product Information
              </h2>

              <div className="space-y-4">

                <label className="block">
                  <span className={labelClass}>
                    PRODUCT NAME *
                  </span>

                  <input
                    required
                    maxLength={300}
                    value={name}
                    onChange={(e) => {
                      setName(e.target.value);

                      if (!isEdit) {
                        setSlug(
                          generateSlug(e.target.value)
                        );
                      }
                    }}
                    className={fieldClass}
                  />
                </label>

                <div className="grid gap-4 sm:grid-cols-2">

                  <label className="block">
                    <span className={labelClass}>
                      URL SLUG
                    </span>

                    <input
                      maxLength={200}
                      value={slug}
                      onChange={(e) =>
                        setSlug(e.target.value)
                      }
                      className={fieldClass}
                    />
                  </label>

                  <label className="block">
                    <span className={labelClass}>
                      SKU
                    </span>

                    <input
                      maxLength={100}
                      value={sku}
                      onChange={(e) =>
                        setSku(e.target.value)
                      }
                      placeholder="AE-HD01"
                      className={fieldClass}
                    />

                    <span className="mt-1 block text-[11px] text-gray-500">
                      Optional, but must be unique.
                    </span>
                  </label>

                </div>

                <label className="block">
                  <span className={labelClass}>
                    SHORT DESCRIPTION
                  </span>

                  <textarea
                    rows={2}
                    maxLength={5000}
                    value={shortDesc}
                    onChange={(e) =>
                      setShortDesc(e.target.value)
                    }
                    className={fieldClass}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>
                    FULL DESCRIPTION
                  </span>

                  <textarea
                    rows={5}
                    maxLength={50000}
                    value={description}
                    onChange={(e) =>
                      setDescription(e.target.value)
                    }
                    className={fieldClass}
                  />
                </label>

              </div>
            </section>

            {/* PRICING */}

            <section className={sectionClass}>
              <h2 className="mb-4 font-semibold">
                Pricing & Discount
              </h2>

              <div className="grid gap-4 sm:grid-cols-3">

                <label className="block">
                  <span className={labelClass}>
                    ORIGINAL PRICE / MRP (₹)
                  </span>

                  <input
                    type="number"
                    min="0.01"
                    max={MAX_RUPEES}
                    step="0.01"
                    value={originalPrice}
                    onChange={(e) =>
                      handleOriginalPriceChange(
                        e.target.value
                      )
                    }
                    className={fieldClass}
                    placeholder="5000"
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>
                    DISCOUNT (%)
                  </span>

                  <input
                    type="number"
                    min="0"
                    max="100"
                    step="0.01"
                    value={discountPercent}
                    onChange={(e) =>
                      handleDiscountChange(
                        e.target.value
                      )
                    }
                    className={fieldClass}
                  />
                </label>

                <label className="block">
                  <span className={labelClass}>
                    SELLING PRICE (₹) *
                  </span>

                  <input
                    type="number"
                    required
                    min="0"
                    max={MAX_RUPEES}
                    step="0.01"
                    value={price}
                    onChange={(e) =>
                      handlePriceChange(
                        e.target.value
                      )
                    }
                    className={fieldClass}
                    placeholder="4000"
                  />
                </label>

              </div>

              {sellingPaise !== null &&
                originalPaise !== null &&
                originalPaise > sellingPaise && (
                  <div className="mt-4 rounded-md border border-green-200 bg-green-50 p-4">

                    <p className="text-sm font-semibold text-green-800">
                      Discount Preview
                    </p>

                    <div className="mt-2 flex flex-wrap items-center gap-3">

                      <strong>
                        {formatPrice(sellingPaise)}
                      </strong>

                      <span className="text-gray-400 line-through">
                        {formatPrice(originalPaise)}
                      </span>

                      <span className="text-sm font-bold text-green-700">
                        {calculateDiscount(
                          price,
                          originalPrice
                        )}% OFF
                      </span>

                    </div>

                  </div>
              )}

              <p className="mt-3 text-xs leading-relaxed text-gray-500">
                Changing discount calculates the selling price.
                Changing MRP preserves the current selling price.
              </p>
            </section>

            {/* PRODUCT IMAGE */}

<section className={sectionClass}>
  <h2 className="mb-4 font-semibold">
    Product Image
  </h2>

  {/* RECOMMENDED IMAGE DIMENSIONS */}

  <div className="mb-4 rounded-md border border-gray-200 bg-gray-50 p-3">

    <p className="text-xs font-semibold text-gray-800">
      Recommended: 1200 × 1200 px (1:1)
    </p>

    <p className="mt-1 text-xs leading-relaxed text-gray-500">
      Width: 1200 px — Height: 1200 px.
      Use a high-quality square product image
      with a clean background and sufficient
      space around the product.
      The full image will remain visible
      without cropping or stretching.
    </p>

  </div>

  <ProductImageInput
    value={imageUrl}
    onChange={setImageUrl}
  />

  <p className="mt-4 text-xs leading-relaxed text-gray-500">
    Upload an image or enter a direct image URL.
    Additional existing gallery images are preserved.
  </p>
</section>

            {/* SPECIFICATIONS */}

            <section className={sectionClass}>
              <h2 className="mb-4 font-semibold">
                Product Specifications
              </h2>

              <div className="space-y-3">

                {specs.map((spec, index) => (
                  <div
                    key={index}
                    className="flex items-center gap-2"
                  >
                    <input
                      aria-label={`Specification ${index + 1}`}
                      value={spec}
                      maxLength={2202}
                      onChange={(e) =>
                        setSpecs((previous) =>
                          previous.map(
                            (item, i) =>
                              i === index
                                ? e.target.value
                                : item
                          )
                        )
                      }
                      className={fieldClass}
                      placeholder="Power: 2000W"
                    />

                    <button
                      type="button"
                      aria-label="Remove specification"
                      onClick={() =>
                        setSpecs((previous) =>
                          previous.filter(
                            (_, i) => i !== index
                          )
                        )
                      }
                      className="rounded-md p-2 text-red-600 hover:bg-red-50"
                    >
                      <Trash2 size={16} />
                    </button>

                  </div>
                ))}

                <button
                  type="button"
                  disabled={specs.length >= 100}
                  onClick={() =>
                    setSpecs((previous) => [
                      ...previous,
                      '',
                    ])
                  }
                  className="flex items-center gap-2 text-sm text-gray-600 disabled:opacity-50"
                >
                  <Plus size={15} />
                  Add Specification
                </button>

              </div>
            </section>

          </div>

          {/* SIDEBAR */}

          <div className="min-w-0 space-y-6">

            <section className={sectionClass}>
              <h2 className="mb-4 font-semibold">
                Status & Visibility
              </h2>

              <label className="block">
                <span className={labelClass}>
                  STATUS
                </span>

                <select
                  value={status}
                  onChange={(e) =>
                    setStatus(e.target.value)
                  }
                  className={fieldClass}
                >
                  <option value="DRAFT">
                    Draft
                  </option>

                  <option value="ACTIVE">
                    Active
                  </option>

                  <option value="SOLD_OUT">
                    Sold Out
                  </option>

                  <option value="ARCHIVED">
                    Archived
                  </option>
                </select>
              </label>

              <label className="mt-4 flex items-center gap-3 text-sm">

                <input
                  type="checkbox"
                  checked={isFeatured}
                  onChange={(e) =>
                    setIsFeatured(e.target.checked)
                  }
                  className="accent-black"
                />

                Featured Product
              </label>

              <label className="mt-3 flex items-center gap-3 text-sm">

                <input
                  type="checkbox"
                  checked={isNew}
                  onChange={(e) =>
                    setIsNew(e.target.checked)
                  }
                  className="accent-black"
                />

                New Arrival
              </label>

              <label className="mt-4 block">
                <span className={labelClass}>
                  PRODUCT DISPLAY ORDER
                </span>

                <input
                  type="number"
                  min="0"
                  max={MAX_PAISE}
                  step="1"
                  value={displayOrder}
                  onChange={(e) =>
                    setDisplayOrder(e.target.value)
                  }
                  className={fieldClass}
                />
              </label>

            </section>

            {/* PRODUCT BADGE */}

            <section className={sectionClass}>
              <h2 className="mb-4 font-semibold">
                Product Badge
              </h2>

              <input
                aria-label="Product badge"
                value={badgeText}
                maxLength={100}
                onChange={(e) =>
                  setBadgeText(e.target.value)
                }
                className={fieldClass}
                placeholder="BESTSELLER"
              />
            </section>

            {/* CATEGORIES */}

            <section className={sectionClass}>
              <h2 className="mb-4 font-semibold">
                Categories
              </h2>

              {categories.length === 0 && (
                <p className="text-xs text-gray-500">
                  No categories available.
                </p>
              )}

              <div className="max-h-72 space-y-3 overflow-y-auto">

                {categories.map((category) => (
                  <label
                    key={category.id}
                    className="flex items-center gap-3 text-sm"
                  >
                    <input
                      type="checkbox"
                      checked={selectedCategories.includes(
                        category.id
                      )}
                      onChange={(e) => {
                        const checked = e.target.checked;

                        setSelectedCategories(
                          (previous) =>
                            checked
                              ? [
                                  ...new Set([
                                    ...previous,
                                    category.id,
                                  ]),
                                ]
                              : previous.filter(
                                  (id) => id !== category.id
                                )
                        );
                      }}
                      className="accent-black"
                    />

                    {category.label}
                  </label>
                ))}

              </div>
            </section>

            {/* SAVE BUTTONS */}

            <section className={`${sectionClass} space-y-3`}>

              <button
                type="submit"
                disabled={busy || stale}
                className="flex w-full items-center justify-center gap-2 rounded-md bg-black py-3 text-xs font-bold text-white disabled:opacity-50"
              >

                {busy
                  ? <Loader2 size={16} className="animate-spin" />
                  : <Save size={16} />}

                {busy
                  ? 'SAVING...'
                  : 'SAVE PRODUCT'}

              </button>

              {status !== 'ACTIVE' && (
                <button
                  type="button"
                  disabled={busy || stale}
                  onClick={(e) =>
                    handleSubmit(e, 'ACTIVE')
                  }
                  className="w-full rounded-md bg-green-700 py-3 text-xs font-bold text-white disabled:opacity-50"
                >
                  SAVE & PUBLISH
                </button>
              )}

              {stale && (
                <p className="text-xs text-red-600">
                  Reload the latest product before saving.
                </p>
              )}

            </section>

          </div>
        </div>

      </fieldset>
    </form>
  );
}