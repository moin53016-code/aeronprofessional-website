'use client';

import {
  useId,
  useMemo,
  useRef,
  useState,
  useTransition,
  type FormEvent,
} from 'react';

import { useRouter } from 'next/navigation';

import {
  Plus,
  Edit2,
  Trash2,
  Save,
  X,
  ShoppingBag,
  CheckCircle2,
  Loader2,
  Package,
  Power,
  Eye,
  LockKeyhole,
  ChevronDown,
  ChevronUp,
  Search,
  Store,
  Link2,
  PackageX,
  AlertCircle,
} from 'lucide-react';

// ==========================================
// PRODUCT TYPES
// ==========================================

interface ProductOption {
  id: string;
  name: string;
  sku: string | null;
  status: string;
}

// ==========================================
// MARKETPLACE TYPES
// SAVED URL IS INTENTIONALLY EXCLUDED
// ==========================================

interface Marketplace {
  id: string;
  productId: string;
  name: string;
  slug: string;
  badgeText: string | null;
  tagline: string | null;
  isActive: boolean;

  product: {
    id: string;
    name: string;
    status: string;
  };
}

// ==========================================
// COMPONENT PROPS
// ==========================================

interface MarketplaceListProps {
  initialMarketplaces: Marketplace[];
  products: ProductOption[];
  canManage: boolean;
}

// ==========================================
// FILTER TYPES
// ==========================================

type FilterType =
  | 'all'
  | 'with'
  | 'without';

// ==========================================
// MARKETPLACE FORM FIELDS
// ==========================================

interface Fields {
  productId: string;
  name: string;
  badgeText: string;
  tagline: string;
  url: string;
}

const emptyFields: Fields = {
  productId: '',
  name: '',
  badgeText: '',
  tagline: '',
  url: '',
};

// ==========================================
// SHARED STYLES
// ==========================================

const fieldClass =
  'w-full min-w-0 rounded-md border border-gray-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-black focus:ring-1 focus:ring-black disabled:bg-gray-100';

const labelClass =
  'mb-2 block text-xs font-bold tracking-wider text-gray-600';

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-md bg-black px-4 py-3 text-xs font-bold tracking-wider text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50';

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-3 text-xs font-semibold text-gray-600 transition hover:bg-gray-50 disabled:cursor-not-allowed disabled:opacity-50';

// ==========================================
// PRODUCT STATUS STYLING
// ==========================================

function getProductStatusClass(
  status: string
): string {
  switch (status) {
    case 'ACTIVE':
      return 'bg-green-100 text-green-700';

    case 'SOLD_OUT':
      return 'bg-amber-100 text-amber-700';

    case 'DRAFT':
      return 'bg-blue-100 text-blue-700';

    case 'ARCHIVED':
      return 'bg-gray-100 text-gray-500';

    default:
      return 'bg-gray-100 text-gray-600';
  }
}

// ==========================================
// PRODUCT STATUS LABEL
// ==========================================

function formatStatus(status: string) {
  return status.replaceAll('_', ' ');
}

// ==========================================
// MARKETPLACE URL VALIDATION
// BACKEND VALIDATION REMAINS MANDATORY
// ==========================================

function isValidHttpsUrl(
  value: string
): boolean {
  try {
    const url = new URL(value);

    return (
      url.protocol === 'https:' &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password &&
      !url.port &&
      !/[\x00-\x20\x7F\\]/.test(value)
    );
  } catch {
    return false;
  }
}

// ==========================================
// STATISTICS CARD
// ==========================================

interface StatCardProps {
  label: string;
  value: number;
  icon: typeof Package;
  iconClass?: string;
  valueClass?: string;
}

function StatCard({
  label,
  value,
  icon: Icon,
  iconClass = 'text-gray-400',
  valueClass = 'text-gray-900',
}: StatCardProps) {
  return (
    <div className="min-w-0 rounded-lg border border-gray-200 bg-white p-4 sm:p-5">

      <div className="flex items-start justify-between gap-2">

        <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500 sm:text-xs">
          {label}
        </p>

        <Icon
          size={20}
          className={`shrink-0 ${iconClass}`}
        />

      </div>

      <p
        className={`mt-3 text-2xl font-bold tabular-nums sm:text-3xl ${valueClass}`}
      >
        {value}
      </p>

    </div>
  );
}

// ==========================================
// MARKETPLACE FORM PROPS
// ==========================================

interface MarketplaceFormProps {
  product: ProductOption;
  data: Fields;
  editing: boolean;
  saving: boolean;

  onChange: (value: Fields) => void;

  onSubmit: (
    event: FormEvent<HTMLFormElement>
  ) => void;

  onCancel: () => void;
}

// ==========================================
// ADD / EDIT MARKETPLACE FORM
// ==========================================

function MarketplaceForm({
  product,
  data,
  editing,
  saving,
  onChange,
  onSubmit,
  onCancel,
}: MarketplaceFormProps) {
  const formId = useId();

  function updateField(
    key: Exclude<keyof Fields, 'productId'>,
    value: string
  ) {
    onChange({
      ...data,
      [key]: value,
    });
  }

  const canSubmit =
    !saving &&
    data.productId === product.id &&
    Boolean(data.name.trim()) &&
    (editing || Boolean(data.url.trim())) &&
    (
      !data.url.trim() ||
      isValidHttpsUrl(data.url.trim())
    );

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5 rounded-lg border border-gray-200 bg-white p-4 sm:p-6"
    >

      {/* FORM HEADING */}

      <div className="flex items-start justify-between gap-3">

        <div>
          <h3 className="text-base font-semibold text-gray-900">
            {editing
              ? 'Edit Marketplace'
              : 'Add Marketplace'}
          </h3>

          <p className="mt-1 text-xs leading-relaxed text-gray-500">
            {editing
              ? 'Update this product marketplace.'
              : 'Add a purchase link for this product.'}
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={onCancel}
          aria-label="Close marketplace form"
          className="rounded-md p-2 text-gray-500 hover:bg-gray-100 disabled:opacity-50"
        >
          <X size={18} />
        </button>

      </div>

      {/* LOCKED PRODUCT SELECTION */}

      <div>
        <p className={labelClass}>
          SELECTED PRODUCT
          <span className="ml-1 text-red-600">*</span>
        </p>

        <div className="flex items-center gap-3 rounded-md border border-gray-200 bg-gray-50 p-3">

          <Package
            size={20}
            className="shrink-0 text-[#977447]"
          />

          <div className="min-w-0 flex-1">

            <p className="break-words text-sm font-semibold text-gray-800">
              {product.name}
            </p>

            {product.sku && (
              <p className="mt-1 break-all text-xs text-gray-500">
                SKU: {product.sku}
              </p>
            )}

          </div>

          <LockKeyhole
            size={16}
            className="shrink-0 text-gray-400"
          />

        </div>

        <p className="mt-2 text-xs text-gray-500">
          This marketplace belongs only to the selected
          product.
        </p>

      </div>

      {/* MARKETPLACE FIELDS */}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

        {/* MARKETPLACE NAME */}

        <div>

          <label
            htmlFor={`${formId}-name`}
            className={labelClass}
          >
            MARKETPLACE NAME
            <span className="ml-1 text-red-600">*</span>
          </label>

          <input
            id={`${formId}-name`}
            type="text"
            required
            maxLength={150}
            disabled={saving}
            value={data.name}
            onChange={(event) =>
              updateField(
                'name',
                event.target.value
              )
            }
            placeholder="Amazon India"
            className={fieldClass}
          />

        </div>

        {/* TAG NAME */}

        <div>

          <label
            htmlFor={`${formId}-badge`}
            className={labelClass}
          >
            TAG NAME
          </label>

          <input
            id={`${formId}-badge`}
            type="text"
            maxLength={100}
            disabled={saving}
            value={data.badgeText}
            onChange={(event) =>
              updateField(
                'badgeText',
                event.target.value
              )
            }
            placeholder="OFFICIAL STORE"
            className={fieldClass}
          />

        </div>

        {/* TAGLINE */}

        <div className="md:col-span-2">

          <label
            htmlFor={`${formId}-tagline`}
            className={labelClass}
          >
            TAGLINE
          </label>

          <input
            id={`${formId}-tagline`}
            type="text"
            maxLength={500}
            disabled={saving}
            value={data.tagline}
            onChange={(event) =>
              updateField(
                'tagline',
                event.target.value
              )
            }
            placeholder="Shop on Amazon"
            className={fieldClass}
          />

        </div>

        {/* MARKETPLACE LINK */}

        <div className="md:col-span-2">

          <label
            htmlFor={`${formId}-url`}
            className={labelClass}
          >

            {editing
              ? 'REPLACE MARKETPLACE LINK'
              : 'MARKETPLACE LINK (HTTPS)'}

            {!editing && (
              <span className="ml-1 text-red-600">*</span>
            )}

          </label>

          <input
            id={`${formId}-url`}
            type="url"
            required={!editing}
            autoComplete="off"
            spellCheck={false}
            maxLength={2048}
            disabled={saving}
            value={data.url}
            onChange={(event) =>
              updateField(
                'url',
                event.target.value
              )
            }
            placeholder={
              editing
                ? 'Leave blank to keep existing link'
                : 'https://www.amazon.in/dp/...'
            }
            className={fieldClass}
          />

          {data.url.trim() &&
            !isValidHttpsUrl(data.url.trim()) && (
              <p className="mt-2 text-xs text-red-600">
                Please enter a valid HTTPS link.
              </p>
          )}

          <div className="mt-3 flex items-start gap-2 text-xs leading-relaxed text-gray-500">

            <LockKeyhole
              size={14}
              className="mt-0.5 shrink-0"
            />

            <p>
              {editing
                ? 'The saved link is hidden. Leave this field blank to keep the existing link.'
                : 'The link will be stored in the database and will not be displayed in the admin marketplace list.'}
            </p>

          </div>

        </div>

      </div>

      {/* FORM BUTTONS */}

      <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-4">

        <button
          type="submit"
          disabled={!canSubmit}
          className={primaryButton}
        >

          {saving ? (
            <Loader2
              size={15}
              className="animate-spin"
            />
          ) : (
            <Save size={15} />
          )}

          {saving
            ? 'SAVING...'
            : editing
              ? 'SAVE CHANGES'
              : 'ADD MARKETPLACE'}

        </button>

        <button
          type="button"
          disabled={saving}
          onClick={onCancel}
          className={secondaryButton}
        >
          <X size={15} />
          CANCEL
        </button>

      </div>

    </form>
  );
}

// ==========================================
// MAIN MARKETPLACE COMPONENT
// ==========================================

export default function MarketplaceList({
  initialMarketplaces,
  products,
  canManage,
}: MarketplaceListProps) {
  const router = useRouter();

  const requestLock = useRef(false);

  const [refreshing, startTransition] =
    useTransition();

  const [expandedProductId, setExpandedProductId] =
    useState<string | null>(null);

  const [search, setSearch] =
    useState('');

  const [filter, setFilter] =
    useState<FilterType>('all');

  const [formMode, setFormMode] =
    useState<'add' | 'edit' | null>(null);

  const [editingMarketplaceId, setEditingMarketplaceId] =
    useState<string | null>(null);

  const [deletingMarketplaceId, setDeletingMarketplaceId] =
    useState<string | null>(null);

  const [formData, setFormData] =
    useState<Fields>({ ...emptyFields });

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState('');

  const [success, setSuccess] =
    useState('');

  const busy =
    saving || refreshing;

  // ========================================
  // GROUP MARKETPLACES BY PRODUCT
  // ========================================

  const marketplaceGroups = useMemo(() => {
    const groups =
      new Map<string, Marketplace[]>();

    // INCLUDE ALL PRODUCTS,
    // INCLUDING PRODUCTS WITHOUT LINKS

    for (const product of products) {
      groups.set(product.id, []);
    }

    // ASSIGN EACH MARKETPLACE TO ITS PRODUCT

    for (const marketplace of initialMarketplaces) {
      const group =
        groups.get(marketplace.productId);

      if (group) {
        group.push(marketplace);
      }
    }

    return groups;
  }, [products, initialMarketplaces]);

  // ========================================
  // MARKETPLACE STATISTICS
  // ========================================

  const totalProducts =
    products.length;

  const totalMarketplaces =
    initialMarketplaces.length;

  const activeMarketplaces =
    initialMarketplaces.filter(
      (marketplace) => marketplace.isActive
    ).length;

  const inactiveMarketplaces =
    totalMarketplaces - activeMarketplaces;

  const productsWithoutLinks =
    products.filter(
      (product) =>
        (marketplaceGroups.get(product.id)?.length ?? 0) === 0
    ).length;

  // ========================================
  // SEARCH AND FILTER PRODUCTS
  // ========================================

  const visibleProducts = useMemo(() => {
    const searchTerm =
      search.trim().toLowerCase();

    return products.filter((product) => {
      const links =
        marketplaceGroups.get(product.id) ?? [];

      const matchesSearch =
        !searchTerm ||
        product.name
          .toLowerCase()
          .includes(searchTerm) ||
        (product.sku ?? '')
          .toLowerCase()
          .includes(searchTerm);

      const matchesFilter =
        filter === 'all' ||
        (filter === 'with' && links.length > 0) ||
        (filter === 'without' && links.length === 0);

      return matchesSearch && matchesFilter;
    });
  }, [
    products,
    marketplaceGroups,
    search,
    filter,
  ]);

  // ========================================
  // CLOSE MARKETPLACE FORM
  // ========================================

  function closeForm() {
    setFormMode(null);

    setEditingMarketplaceId(null);

    setDeletingMarketplaceId(null);

    setFormData({ ...emptyFields });

    setError('');
  }

  // ========================================
  // EXPAND / COLLAPSE PRODUCT
  // ========================================

  function toggleProduct(productId: string) {
    if (busy || requestLock.current) {
      return;
    }

    closeForm();

    setSuccess('');

    setExpandedProductId((current) =>
      current === productId
        ? null
        : productId
    );
  }

  // ========================================
  // OPEN ADD MARKETPLACE FORM
  // ========================================

  function openAddForm(product: ProductOption) {
    if (
      !canManage ||
      busy ||
      requestLock.current
    ) {
      return;
    }

    setExpandedProductId(product.id);

    setEditingMarketplaceId(null);

    setDeletingMarketplaceId(null);

    setFormMode('add');

    setFormData({
      ...emptyFields,

      // AUTOMATICALLY SELECT PRODUCT

      productId: product.id,
    });

    setError('');

    setSuccess('');
  }

  // ========================================
  // OPEN EDIT MARKETPLACE FORM
  // NEVER PREFILL EXISTING URL
  // ========================================

  function openEditForm(
    marketplace: Marketplace
  ) {
    if (
      !canManage ||
      busy ||
      requestLock.current
    ) {
      return;
    }

    setExpandedProductId(
      marketplace.productId
    );

    setEditingMarketplaceId(
      marketplace.id
    );

    setDeletingMarketplaceId(null);

    setFormMode('edit');

    setFormData({
      productId:
        marketplace.productId,

      name:
        marketplace.name,

      badgeText:
        marketplace.badgeText ?? '',

      tagline:
        marketplace.tagline ?? '',

      // NEVER DISPLAY SAVED URL

      url: '',
    });

    setError('');

    setSuccess('');
  }

  // ========================================
  // PROTECTED MARKETPLACE API REQUEST
  // ========================================

  async function request(
    endpoint: string,

    method:
      | 'POST'
      | 'PUT'
      | 'PATCH'
      | 'DELETE',

    payload?: Record<string, unknown>
  ): Promise<boolean> {
    if (
      !canManage ||
      busy ||
      requestLock.current
    ) {
      return false;
    }

    requestLock.current = true;

    setSaving(true);

    setError('');

    setSuccess('');

    try {
      const response = await fetch(
        endpoint,
        {
          method,

          credentials: 'same-origin',

          cache: 'no-store',

          ...(payload
            ? {
                headers: {
                  'Content-Type':
                    'application/json',
                },

                body: JSON.stringify(payload),
              }
            : {}),
        }
      );

      const result = await response
        .json()
        .catch(() => null);

      // HANDLE EXPIRED SESSION

      if (response.status === 401) {
        throw new Error(
          'Your session has expired. Please log in again.'
        );
      }

      // HANDLE PERMISSION / CSRF FAILURE

      if (response.status === 403) {
        throw new Error(
          'You do not have permission to perform this action, or the request origin could not be verified.'
        );
      }

      // VALIDATE SERVER RESPONSE

      if (
        !response.ok ||
        !result?.success
      ) {
        throw new Error(
          typeof result?.error === 'string'
            ? result.error
            : 'Marketplace request failed.'
        );
      }

      // SHOW SUCCESS MESSAGE

      setSuccess(
        typeof result.message === 'string'
          ? result.message
          : 'Marketplace updated successfully.'
      );

      // REFRESH DATABASE-BACKED PAGE DATA
      // KEEP EXPANDED PRODUCT OPEN

      startTransition(() => {
        router.refresh();
      });

      return true;

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to complete marketplace request.'
      );

      return false;

    } finally {
      requestLock.current = false;

      setSaving(false);
    }
  }

  // ========================================
  // CREATE OR EDIT MARKETPLACE
  // ========================================

  async function saveMarketplace(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (
      !canManage ||
      busy ||
      requestLock.current ||
      !formMode
    ) {
      return;
    }

    setError('');

    // VERIFY LOCKED PRODUCT

    if (
      !formData.productId ||
      formData.productId !== expandedProductId
    ) {
      setError(
        'Please select a valid product.'
      );

      return;
    }

    // VERIFY PRODUCT STILL EXISTS

    const productExists = products.some(
      (product) =>
        product.id === formData.productId
    );

    if (!productExists) {
      setError(
        'Selected product is no longer available. Refresh the page.'
      );

      return;
    }

    // VERIFY MARKETPLACE NAME

    const name = formData.name.trim();

    if (!name) {
      setError(
        'Marketplace name is required.'
      );

      return;
    }

    // VERIFY MARKETPLACE URL

    const url = formData.url.trim();

    if (formMode === 'add' && !url) {
      setError(
        'Marketplace link is required.'
      );

      return;
    }

    if (url && !isValidHttpsUrl(url)) {
      setError(
        'Please enter a valid HTTPS marketplace link.'
      );

      return;
    }

    // VERIFY EDITING ENTRY BELONGS
    // TO THE CURRENT PRODUCT

    if (formMode === 'edit') {
      const existingMarketplace =
        initialMarketplaces.find(
          (marketplace) =>
            marketplace.id === editingMarketplaceId &&
            marketplace.productId === formData.productId
        );

      if (!existingMarketplace) {
        setError(
          'Marketplace entry is no longer available.'
        );

        return;
      }
    }

    // CLIENT-SIDE DUPLICATE CHECK
    // DATABASE UNIQUE CONSTRAINT ALSO APPLIES

    const duplicate =
      (
        marketplaceGroups.get(formData.productId) ??
        []
      ).some(
        (marketplace) =>
          marketplace.id !== editingMarketplaceId &&
          marketplace.name.trim().toLowerCase() ===
            name.toLowerCase()
      );

    if (duplicate) {
      setError(
        'This marketplace is already added for this product.'
      );

      return;
    }

    // BUILD REQUEST PAYLOAD

    const payload = {
      productId:
        formData.productId,

      name,

      badgeText:
        formData.badgeText.trim() || null,

      tagline:
        formData.tagline.trim() || null,

      // OMIT URL WHEN EDITING WITHOUT
      // CHANGING THE EXISTING SAVED LINK

      ...(url
        ? { url }
        : {}),
    };

    const isEditing =
      formMode === 'edit';

    const endpoint =
      isEditing
        ? `/api/admin/marketplaces/${encodeURIComponent(
            editingMarketplaceId!
          )}`
        : '/api/admin/marketplaces';

    const saved = await request(
      endpoint,

      isEditing ? 'PUT' : 'POST',

      payload
    );

    if (saved) {
      closeForm();
    }
  }

  // ========================================
  // ACTIVATE / DEACTIVATE MARKETPLACE
  // ========================================

  async function toggleMarketplaceStatus(
    marketplace: Marketplace
  ) {
    await request(
      `/api/admin/marketplaces/${encodeURIComponent(
        marketplace.id
      )}`,

      'PATCH',

      {
        isActive:
          !marketplace.isActive,
      }
    );
  }

  // ========================================
  // OPEN DELETE CONFIRMATION
  // ========================================

  function openDeleteConfirmation(
    marketplace: Marketplace
  ) {
    if (
      !canManage ||
      busy ||
      requestLock.current
    ) {
      return;
    }

    closeForm();

    setSuccess('');

    setDeletingMarketplaceId(
      marketplace.id
    );
  }

  // ========================================
  // DELETE INDIVIDUAL MARKETPLACE
  // ========================================

  async function deleteMarketplace(
    marketplace: Marketplace
  ) {
    if (
      deletingMarketplaceId !== marketplace.id
    ) {
      return;
    }

    const deleted = await request(
      `/api/admin/marketplaces/${encodeURIComponent(
        marketplace.id
      )}`,

      'DELETE'
    );

    if (deleted) {
      setDeletingMarketplaceId(null);

      if (
        editingMarketplaceId === marketplace.id
      ) {
        closeForm();
      }
    }
  }

  // ========================================
  // FILTER OPTIONS
  // ========================================

  const filters: Array<{
    value: FilterType;
    label: string;
    count: number;
  }> = [
    {
      value: 'all',

      label: 'All Products',

      count: totalProducts,
    },

    {
      value: 'with',

      label: 'With Links',

      count:
        totalProducts -
        productsWithoutLinks,
    },

    {
      value: 'without',

      label: 'Without Links',

      count: productsWithoutLinks,
    },
  ];

  // ========================================
  // RENDER MARKETPLACE MANAGEMENT
  // ========================================

  return (
    <div className="w-full min-w-0 space-y-6">

      {/* ===================================
          DASHBOARD STATISTICS
          =================================== */}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">

        <StatCard
          label="Total Products"
          value={totalProducts}
          icon={Package}
        />

        <StatCard
          label="Marketplace Links"
          value={totalMarketplaces}
          icon={Store}
          iconClass="text-[#977447]"
        />

        <StatCard
          label="Active Links"
          value={activeMarketplaces}
          icon={CheckCircle2}
          iconClass="text-green-600"
          valueClass="text-green-700"
        />

        <StatCard
          label="Products Without Links"
          value={productsWithoutLinks}
          icon={PackageX}
          iconClass="text-amber-600"
          valueClass="text-amber-700"
        />

      </div>

      {/* MARKETPLACE STATUS SUMMARY */}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 rounded-lg border border-gray-200 bg-white px-4 py-3 text-xs">

        <div className="flex items-center gap-2">

          <span className="h-2 w-2 rounded-full bg-green-500" />

          <span className="text-gray-600">
            {activeMarketplaces} Active Links
          </span>

        </div>

        <div className="flex items-center gap-2">

          <span className="h-2 w-2 rounded-full bg-gray-400" />

          <span className="text-gray-600">
            {inactiveMarketplaces} Inactive Links
          </span>

        </div>

        <div className="flex items-center gap-2">

          <span className="h-2 w-2 rounded-full bg-amber-500" />

          <span className="text-gray-600">
            {productsWithoutLinks} Products Without Links
          </span>

        </div>

      </div>

      {/* ===================================
          SEARCH AND FILTERS
          =================================== */}

      <div className="space-y-3">

        {/* PRODUCT SEARCH */}

        <div className="relative">

          <Search
            size={18}
            className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />

          <input
            type="search"
            aria-label="Search products"
            value={search}
            disabled={busy}
            onChange={(event) => {
              setSearch(event.target.value);
              closeForm();
            }}
            placeholder="Search product name or SKU..."
            className={`${fieldClass} pl-10`}
          />

        </div>

        {/* FILTER BUTTONS */}

        <div
          role="group"
          aria-label="Filter products by marketplace links"
          className="grid grid-cols-1 gap-2 rounded-lg border border-gray-200 bg-gray-50 p-1.5 sm:grid-cols-3"
        >

          {filters.map((item) => (
            <button
              key={item.value}
              type="button"
              disabled={busy}
              aria-pressed={filter === item.value}
              onClick={() => {
                setFilter(item.value);
                closeForm();
              }}
              className={`flex items-center justify-center gap-2 rounded-md px-2 py-3 text-[11px] font-semibold transition disabled:opacity-50 sm:text-xs ${
                filter === item.value
                  ? 'bg-black text-white shadow-sm'
                  : 'text-gray-600 hover:bg-gray-200'
              }`}
            >

              {item.label}

              <span
                className={`rounded-full px-1.5 py-0.5 text-[10px] ${
                  filter === item.value
                    ? 'bg-white/20 text-white'
                    : 'bg-gray-200 text-gray-600'
                }`}
              >
                {item.count}
              </span>

            </button>
          ))}

        </div>

        <p className="text-xs text-gray-500">
          Showing {visibleProducts.length} of{' '}
          {totalProducts} products
        </p>

      </div>

      {/* ===================================
          SUCCESS MESSAGE
          =================================== */}

      {success && (
        <div
          role="status"
          className="flex items-start gap-3 rounded-lg border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >

          <CheckCircle2
            size={18}
            className="mt-0.5 shrink-0"
          />

          <p className="min-w-0 flex-1 break-words">
            {success}
          </p>

          <button
            type="button"
            aria-label="Dismiss success message"
            onClick={() => setSuccess('')}
            className="shrink-0"
          >
            <X size={16} />
          </button>

        </div>
      )}

      {/* ERROR MESSAGE OUTSIDE EXPANDED GROUP */}

      {error && !expandedProductId && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-lg border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >

          <AlertCircle
            size={18}
            className="shrink-0"
          />

          <p>{error}</p>

        </div>
      )}

      {/* ===================================
          NO PRODUCTS AVAILABLE
          =================================== */}

      {products.length === 0 && (
        <div className="rounded-lg border border-gray-200 bg-white px-5 py-14 text-center">

          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-gray-100">

            <PackageX
              size={30}
              className="text-gray-400"
            />

          </div>

          <h3 className="mt-4 text-base font-semibold text-gray-900">
            No products available
          </h3>

          <p className="mx-auto mt-2 max-w-sm text-sm leading-relaxed text-gray-500">
            Add a product in the Products section
            before assigning marketplace links.
          </p>

        </div>
      )}

      {/* NO MATCHING SEARCH RESULTS */}

      {products.length > 0 &&
        visibleProducts.length === 0 && (
          <div className="rounded-lg border border-gray-200 bg-white px-5 py-12 text-center">

            <Search
              size={30}
              className="mx-auto text-gray-400"
            />

            <h3 className="mt-4 text-sm font-semibold text-gray-900">
              No matching products found
            </h3>

            <p className="mt-2 text-xs text-gray-500">
              Try another search or change your filter.
            </p>

            <button
              type="button"
              disabled={busy}
              onClick={() => {
                setSearch('');
                setFilter('all');
                closeForm();
              }}
              className={`${secondaryButton} mt-5`}
            >
              CLEAR FILTERS
            </button>

          </div>
        )}

      {/* ===================================
          PRODUCT-WISE MARKETPLACE ACCORDION
          =================================== */}

      <div className="space-y-3">

        {visibleProducts.map((product) => {
          const marketplaces =
            marketplaceGroups.get(product.id) ?? [];

          const isExpanded =
            expandedProductId === product.id;

          const marketplaceCount =
            marketplaces.length;

          const activeCount =
            marketplaces.filter(
              (marketplace) =>
                marketplace.isActive
            ).length;

          const inactiveCount =
            marketplaceCount - activeCount;

          const showForm =
            isExpanded &&
            formMode !== null &&
            formData.productId === product.id;

          return (
            <section
              key={product.id}
              className={`overflow-hidden rounded-lg border bg-white transition ${
                isExpanded
                  ? 'border-[#977447]/60 shadow-sm'
                  : 'border-gray-200'
              }`}
            >

              {/* =================================
                  COLLAPSIBLE PRODUCT HEADER
                  ================================= */}

              <button
                type="button"
                disabled={busy}
                aria-expanded={isExpanded}
                aria-controls={`marketplaces-${product.id}`}
                onClick={() =>
                  toggleProduct(product.id)
                }
                className={`flex w-full min-w-0 items-center gap-3 p-4 text-left transition sm:gap-4 sm:p-5 ${
                  isExpanded
                    ? 'bg-[#faf9f6]'
                    : 'hover:bg-gray-50'
                }`}
              >

                {/* PRODUCT ICON */}

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-white sm:h-12 sm:w-12">

                  <Package
                    size={23}
                    className="text-[#977447]"
                  />

                </div>

                {/* PRODUCT INFORMATION */}

                <div className="min-w-0 flex-1">

                  <h2 className="break-words text-sm font-semibold text-gray-900 sm:text-base">
                    {product.name}
                  </h2>

                  <div className="mt-1.5 flex flex-wrap items-center gap-2">

                    {product.sku && (
                      <span className="break-all text-[11px] text-gray-500">
                        SKU: {product.sku}
                      </span>
                    )}

                    <span
                      className={`rounded px-2 py-0.5 text-[9px] font-bold ${getProductStatusClass(
                        product.status
                      )}`}
                    >
                      {formatStatus(product.status)}
                    </span>

                  </div>

                  {/* MOBILE MARKETPLACE COUNT */}

                  <p
                    className={`mt-2 text-xs font-medium sm:hidden ${
                      marketplaceCount > 0
                        ? 'text-green-700'
                        : 'text-gray-500'
                    }`}
                  >

                    {marketplaceCount}{' '}

                    {marketplaceCount === 1
                      ? 'marketplace'
                      : 'marketplaces'} added

                  </p>

                </div>

                {/* DESKTOP MARKETPLACE COUNT */}

                <div className="hidden shrink-0 text-right sm:block">

                  <p
                    className={`text-sm font-semibold ${
                      marketplaceCount > 0
                        ? 'text-green-700'
                        : 'text-gray-500'
                    }`}
                  >
                    {marketplaceCount}{' '}

                    {marketplaceCount === 1
                      ? 'Marketplace'
                      : 'Marketplaces'}
                  </p>

                  <p className="mt-1 text-[11px] text-gray-500">
                    {activeCount} Active
                    {' · '}
                    {inactiveCount} Inactive
                  </p>

                </div>

                {/* EXPAND / COLLAPSE ICON */}

                <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-md border border-gray-200 bg-white">

                  {isExpanded ? (
                    <ChevronUp
                      size={17}
                      className="text-gray-600"
                    />
                  ) : (
                    <ChevronDown
                      size={17}
                      className="text-gray-600"
                    />
                  )}

                </div>

              </button>

              {/* =================================
                  EXPANDED PRODUCT CONTENT
                  ================================= */}

              {isExpanded && (
                <div
                  id={`marketplaces-${product.id}`}
                  className="space-y-4 border-t border-gray-200 bg-gray-50/50 p-3 sm:p-5"
                >

                  {/* EXPANDED SECTION HEADER */}

                  <div className="flex flex-wrap items-center justify-between gap-3">

                    <div>

                      <h3 className="text-sm font-semibold text-gray-800">
                        Assigned Marketplaces
                        {' '}
                        ({marketplaceCount})
                      </h3>

                      <p className="mt-1 text-xs text-gray-500">
                        {activeCount} active
                        {' · '}
                        {inactiveCount} inactive
                      </p>

                    </div>

                    {/* ADD MARKETPLACE BUTTON */}

                    {canManage && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          if (
                            showForm &&
                            formMode === 'add'
                          ) {
                            closeForm();
                          } else {
                            openAddForm(product);
                          }
                        }}
                        className={primaryButton}
                      >

                        {showForm &&
                        formMode === 'add' ? (
                          <X size={15} />
                        ) : (
                          <Plus size={15} />
                        )}

                        {showForm &&
                        formMode === 'add'
                          ? 'CANCEL'
                          : 'ADD MARKETPLACE'}

                      </button>
                    )}

                  </div>

                  {/* ERROR MESSAGE */}

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
                    >

                      <AlertCircle
                        size={17}
                        className="mt-0.5 shrink-0"
                      />

                      <p className="break-words">
                        {error}
                      </p>

                    </div>
                  )}

                  {/* ADD MARKETPLACE FORM */}

                  {canManage &&
                    showForm &&
                    formMode === 'add' && (
                      <MarketplaceForm
                        product={product}
                        data={formData}
                        editing={false}
                        saving={busy}
                        onChange={setFormData}
                        onSubmit={saveMarketplace}
                        onCancel={closeForm}
                      />
                    )}

                  {/* ===========================
                      EMPTY MARKETPLACE STATE
                      =========================== */}

                  {marketplaceCount === 0 &&
                    !(showForm && formMode === 'add') && (
                      <div className="rounded-lg border border-dashed border-gray-300 bg-white px-4 py-10 text-center">

                        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-gray-100">

                          <ShoppingBag
                            size={24}
                            className="text-gray-400"
                          />

                        </div>

                        <h4 className="mt-4 text-sm font-semibold text-gray-900">
                          No marketplaces added
                        </h4>

                        <p className="mx-auto mt-2 max-w-xs text-xs leading-relaxed text-gray-500">
                          This product currently has no purchase
                          links. Its Where to Buy section will
                          remain empty until links are added.
                        </p>

                        {canManage && (
                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              openAddForm(product)
                            }
                            className={`${secondaryButton} mt-4`}
                          >
                            <Plus size={15} />

                            ADD FIRST MARKETPLACE

                          </button>
                        )}

                      </div>
                    )}

                  {/* ===========================
                      INDIVIDUAL MARKETPLACE LIST
                      =========================== */}

                  <div className="space-y-3">

                    {marketplaces.map((marketplace) => {
                      const isEditing =
                        showForm &&
                        formMode === 'edit' &&
                        editingMarketplaceId === marketplace.id;

                      const isDeleting =
                        deletingMarketplaceId === marketplace.id;

                      return (
                        <div
                          key={marketplace.id}
                          className="overflow-hidden rounded-lg border border-gray-200 bg-white"
                        >

                          {/* MARKETPLACE EDIT MODE */}

                          {canManage && isEditing ? (

                            <MarketplaceForm
                              product={product}
                              data={formData}
                              editing={true}
                              saving={busy}
                              onChange={setFormData}
                              onSubmit={saveMarketplace}
                              onCancel={closeForm}
                            />

                          ) : (

                            <div className="p-3 sm:p-4">

                              <div className="flex min-w-0 items-start gap-3">

                                {/* MARKETPLACE ICON */}

                                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-[#faf9f6]">

                                  <ShoppingBag
                                    size={20}
                                    className="text-[#977447]"
                                  />

                                </div>

                                {/* MARKETPLACE INFORMATION */}

                                <div className="min-w-0 flex-1">

                                  <div className="flex flex-wrap items-center gap-2">

                                    <h4 className="break-words text-sm font-semibold text-gray-900">
                                      {marketplace.name}
                                    </h4>

                                    {marketplace.badgeText && (
                                      <span className="break-words rounded bg-[#f5efe6] px-2 py-1 text-[9px] font-bold text-[#977447]">
                                        {marketplace.badgeText}
                                      </span>
                                    )}

                                  </div>

                                  {marketplace.tagline && (
                                    <p className="mt-1.5 break-words text-xs leading-relaxed text-gray-500">
                                      {marketplace.tagline}
                                    </p>
                                  )}

                                  {/* HIDDEN URL STATUS */}

                                  <div className="mt-2 flex flex-wrap items-center gap-2">

                                    <span className="inline-flex items-center gap-1 text-[11px] font-medium text-green-700">

                                      <Link2 size={13} />

                                      Link configured

                                    </span>

                                    <span
                                      className={`rounded px-2 py-0.5 text-[9px] font-bold ${
                                        marketplace.isActive
                                          ? 'bg-green-100 text-green-700'
                                          : 'bg-gray-100 text-gray-500'
                                      }`}
                                    >
                                      {marketplace.isActive
                                        ? 'ACTIVE'
                                        : 'INACTIVE'}
                                    </span>

                                  </div>

                                </div>

                                {/* READ-ONLY INDICATOR */}

                                {!canManage && (
                                  <div className="flex shrink-0 items-center gap-1 text-xs text-gray-400">

                                    <Eye size={15} />

                                    <span className="hidden sm:inline">
                                      View only
                                    </span>

                                  </div>
                                )}

                                {/* DESKTOP ACTIONS */}

                                {canManage && (
                                  <div className="hidden shrink-0 items-center gap-1 sm:flex">

                                    {/* ACTIVATE / DEACTIVATE */}

                                    <button
                                      type="button"
                                      disabled={busy || isDeleting}
                                      title={
                                        marketplace.isActive
                                          ? 'Deactivate marketplace'
                                          : 'Activate marketplace'
                                      }
                                      aria-label={
                                        marketplace.isActive
                                          ? 'Deactivate marketplace'
                                          : 'Activate marketplace'
                                      }
                                      onClick={() =>
                                        toggleMarketplaceStatus(
                                          marketplace
                                        )
                                      }
                                      className={`rounded-md p-2 transition hover:bg-gray-100 disabled:opacity-50 ${
                                        marketplace.isActive
                                          ? 'text-green-600'
                                          : 'text-gray-400'
                                      }`}
                                    >
                                      <Power size={17} />
                                    </button>

                                    {/* EDIT */}

                                    <button
                                      type="button"
                                      disabled={busy}
                                      title="Edit marketplace"
                                      aria-label="Edit marketplace"
                                      onClick={() =>
                                        openEditForm(marketplace)
                                      }
                                      className="rounded-md p-2 text-gray-600 transition hover:bg-gray-100 disabled:opacity-50"
                                    >
                                      <Edit2 size={17} />
                                    </button>

                                    {/* DELETE */}

                                    <button
                                      type="button"
                                      disabled={busy}
                                      title="Delete marketplace"
                                      aria-label="Delete marketplace"
                                      onClick={() =>
                                        openDeleteConfirmation(
                                          marketplace
                                        )
                                      }
                                      className="rounded-md p-2 text-red-600 transition hover:bg-red-50 disabled:opacity-50"
                                    >
                                      <Trash2 size={17} />
                                    </button>

                                  </div>
                                )}

                              </div>

                              {/* MOBILE ACTION BUTTONS */}

                              {canManage && (
                                <div className="mt-3 grid grid-cols-3 gap-2 border-t border-gray-100 pt-3 sm:hidden">

                                  <button
                                    type="button"
                                    disabled={busy || isDeleting}
                                    onClick={() =>
                                      toggleMarketplaceStatus(
                                        marketplace
                                      )
                                    }
                                    className={`flex items-center justify-center gap-1 rounded-md border border-gray-200 px-1 py-2 text-[10px] font-semibold disabled:opacity-50 ${
                                      marketplace.isActive
                                        ? 'text-green-700'
                                        : 'text-gray-500'
                                    }`}
                                  >

                                    <Power size={13} />

                                    {marketplace.isActive
                                      ? 'Disable'
                                      : 'Enable'}

                                  </button>

                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      openEditForm(marketplace)
                                    }
                                    className="flex items-center justify-center gap-1 rounded-md border border-gray-200 px-1 py-2 text-[10px] font-semibold text-gray-600 disabled:opacity-50"
                                  >

                                    <Edit2 size={13} />

                                    Edit

                                  </button>

                                  <button
                                    type="button"
                                    disabled={busy}
                                    onClick={() =>
                                      openDeleteConfirmation(
                                        marketplace
                                      )
                                    }
                                    className="flex items-center justify-center gap-1 rounded-md border border-red-200 px-1 py-2 text-[10px] font-semibold text-red-600 disabled:opacity-50"
                                  >

                                    <Trash2 size={13} />

                                    Delete

                                  </button>

                                </div>
                              )}

                            </div>

                          )}

                          {/* =======================
                              INLINE DELETE CONFIRMATION
                              ======================= */}

                          {canManage && isDeleting && (
                            <div className="space-y-3 border-t border-red-100 bg-red-50 p-4">

                              <div className="flex items-start gap-2">

                                <AlertCircle
                                  size={18}
                                  className="mt-0.5 shrink-0 text-red-600"
                                />

                                <div>

                                  <p className="text-sm font-semibold text-red-800">
                                    Delete {marketplace.name}?
                                  </p>

                                  <p className="mt-1 text-xs leading-relaxed text-red-700">
                                    This will remove the marketplace
                                    from {product.name} only.
                                    Other products will not be affected.
                                  </p>

                                </div>

                              </div>

                              <div className="flex flex-wrap gap-2">

                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    deleteMarketplace(marketplace)
                                  }
                                  className="inline-flex items-center justify-center gap-2 rounded-md bg-red-600 px-4 py-2.5 text-xs font-bold text-white hover:bg-red-700 disabled:opacity-50"
                                >

                                  {saving ? (
                                    <Loader2
                                      size={14}
                                      className="animate-spin"
                                    />
                                  ) : (
                                    <Trash2 size={14} />
                                  )}

                                  {saving
                                    ? 'DELETING...'
                                    : 'CONFIRM DELETE'}

                                </button>

                                <button
                                  type="button"
                                  disabled={busy}
                                  onClick={() =>
                                    setDeletingMarketplaceId(null)
                                  }
                                  className={secondaryButton}
                                >
                                  CANCEL
                                </button>

                              </div>

                            </div>
                          )}

                        </div>
                      );
                    })}

                  </div>

                  {/* PRODUCT GROUP FOOTER */}

                  <div className="flex items-start gap-2 border-t border-gray-200 pt-3">

                    <LockKeyhole
                      size={13}
                      className="mt-0.5 shrink-0 text-gray-400"
                    />

                    <p className="text-[11px] leading-relaxed text-gray-500">
                      All marketplace links are assigned only
                      to this product. Saved URLs are hidden
                      from the admin list.
                    </p>

                  </div>

                </div>
              )}

            </section>
          );
        })}

      </div>

      {/* REFRESH INDICATOR */}

      {refreshing && (
        <div
          role="status"
          className="flex items-center justify-center gap-2 py-3 text-xs text-gray-500"
        >

          <Loader2
            size={15}
            className="animate-spin"
          />

          Refreshing marketplace data...

        </div>
      )}

    </div>
  );
}