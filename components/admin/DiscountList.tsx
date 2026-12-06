'use client';

import {
  useEffect,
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
  Trash2,
  Edit2,
  Save,
  X,
  Tag,
  Search,
  CalendarDays,
  Package,
  CheckCircle2,
  Clock,
  Power,
  Loader2,
  AlertCircle,
  ChevronDown,
  ChevronUp,
  Eye,
  Info,
} from 'lucide-react';

// ==========================================
// TYPES
// ==========================================

interface ProductOption {
  id: string;
  name: string;
  sku: string | null;
  status: string;
  priceInPaise: number;
  originalPriceInPaise: number | null;
}

interface DiscountCampaign {
  id: string;
  name: string;
  description: string | null;
  discountLabel: string | null;
  isActive: boolean;
  startsAt: string | null;
  endsAt: string | null;
  createdAt: string;
  productIds: string[];
}

interface DiscountListProps {
  initialCampaigns: DiscountCampaign[];
  products: ProductOption[];
  canManage: boolean;
  serverNow: string;
}

type CampaignStatus =
  | 'ACTIVE'
  | 'SCHEDULED'
  | 'EXPIRED'
  | 'INACTIVE';

type FilterType =
  | 'ALL'
  | CampaignStatus;

interface CampaignFormData {
  name: string;
  description: string;
  discountLabel: string;
  isActive: boolean;
  startsAt: string;
  endsAt: string;
  productIds: string[];
}

const emptyForm: CampaignFormData = {
  name: '',
  description: '',
  discountLabel: '',
  isActive: true,
  startsAt: '',
  endsAt: '',
  productIds: [],
};

// ==========================================
// STYLES
// ==========================================

const fieldClass =
  'w-full min-w-0 rounded-md border border-gray-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-black disabled:bg-gray-100';

const labelClass =
  'mb-2 block text-xs font-bold tracking-wider text-gray-600';

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-md bg-black px-4 py-3 text-xs font-bold tracking-wider text-white hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50';

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-md border border-gray-300 bg-white px-4 py-3 text-xs font-semibold text-gray-600 hover:bg-gray-50 disabled:opacity-50';

// ==========================================
// DATE AND TIME UTILITIES
// ALL CAMPAIGN INPUTS USE INDIAN TIME
// ==========================================

const IST_OFFSET = 330 * 60 * 1000;

function toISTInput(
  value: string | null
): string {
  if (!value) return '';

  const timestamp = Date.parse(value);

  if (!Number.isFinite(timestamp)) {
    return '';
  }

  return new Date(
    timestamp + IST_OFFSET
  )
    .toISOString()
    .slice(0, 19);
}

function toUTCDate(
  value: string
): string | null {
  if (!value) return null;

  const date = new Date(
    `${value}+05:30`
  );

  if (!Number.isFinite(date.getTime())) {
    throw new Error('Invalid campaign date.');
  }

  return date.toISOString();
}

function formatDate(
  value: string | null,
  fallback: string
): string {
  if (!value) return fallback;

  const date = new Date(value);

  if (!Number.isFinite(date.getTime())) {
    return fallback;
  }

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  }).format(date) + ' IST';
}

function formatPrice(paise: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    maximumFractionDigits: 2,
  }).format(paise / 100);
}

// ==========================================
// CAMPAIGN STATUS
// ==========================================

function getCampaignStatus(
  campaign: DiscountCampaign,
  now: number
): CampaignStatus {
  if (!campaign.isActive) {
    return 'INACTIVE';
  }

  if (
    campaign.endsAt &&
    Date.parse(campaign.endsAt) < now
  ) {
    return 'EXPIRED';
  }

  if (
    campaign.startsAt &&
    Date.parse(campaign.startsAt) > now
  ) {
    return 'SCHEDULED';
  }

  return 'ACTIVE';
}

function getStatusClass(
  status: CampaignStatus
): string {
  switch (status) {
    case 'ACTIVE':
      return 'bg-green-100 text-green-700';

    case 'SCHEDULED':
      return 'bg-blue-100 text-blue-700';

    case 'EXPIRED':
      return 'bg-amber-100 text-amber-700';

    default:
      return 'bg-gray-100 text-gray-500';
  }
}

// ==========================================
// CAMPAIGN FORM
// ==========================================

interface CampaignFormProps {
  data: CampaignFormData;
  products: ProductOption[];
  editing: boolean;
  saving: boolean;

  onChange: (value: CampaignFormData) => void;

  onSubmit: (
    event: FormEvent<HTMLFormElement>
  ) => void;

  onCancel: () => void;
}

function CampaignForm({
  data,
  products,
  editing,
  saving,
  onChange,
  onSubmit,
  onCancel,
}: CampaignFormProps) {
  const formId = useId();

  const [productSearch, setProductSearch] =
    useState('');

  const selectedIds = new Set(data.productIds);

  const search = productSearch
    .trim()
    .toLowerCase();

  const visibleProducts = products.filter(
    (product) =>
      !search ||
      product.name.toLowerCase().includes(search) ||
      (product.sku ?? '')
        .toLowerCase()
        .includes(search)
  );

  function updateField<
    K extends keyof CampaignFormData
  >(
    key: K,
    value: CampaignFormData[K]
  ) {
    onChange({
      ...data,
      [key]: value,
    });
  }

  function toggleProduct(productId: string) {
    const nextIds = selectedIds.has(productId)
      ? data.productIds.filter(
          (id) => id !== productId
        )
      : [...data.productIds, productId];

    if (nextIds.length <= 1000) {
      updateField('productIds', nextIds);
    }
  }

  function selectVisibleProducts() {
    const nextIds = [
      ...new Set([
        ...data.productIds,
        ...visibleProducts.map(
          (product) => product.id
        ),
      ]),
    ];

    if (nextIds.length <= 1000) {
      updateField('productIds', nextIds);
    }
  }

  const dateInvalid =
    Boolean(data.startsAt) &&
    Boolean(data.endsAt) &&
    data.endsAt < data.startsAt;

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5 rounded-lg border border-gray-200 bg-white p-4 sm:p-6"
    >

      {/* FORM HEADING */}

      <div className="flex items-start justify-between">

        <div>
          <h2 className="text-lg font-semibold text-gray-900">
            {editing
              ? 'Edit Promotional Campaign'
              : 'Create Promotional Campaign'}
          </h2>

          <p className="mt-1 text-xs text-gray-500">
            Configure a promotional badge,
            schedule and product assignments.
          </p>
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={onCancel}
          aria-label="Close campaign form"
          className="rounded-md p-2 text-gray-500 hover:bg-gray-100"
        >
          <X size={18} />
        </button>

      </div>

      {/* CAMPAIGN INFORMATION */}

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

        <div>
          <label
            htmlFor={`${formId}-name`}
            className={labelClass}
          >
            CAMPAIGN NAME *
          </label>

          <input
            id={`${formId}-name`}
            required
            maxLength={200}
            disabled={saving}
            value={data.name}
            onChange={(event) =>
              updateField(
                'name',
                event.target.value
              )
            }
            placeholder="Festival Sale"
            className={fieldClass}
          />
        </div>

        <div>
          <label
            htmlFor={`${formId}-badge`}
            className={labelClass}
          >
            PROMOTIONAL BADGE / LABEL
          </label>

          <input
            id={`${formId}-badge`}
            maxLength={150}
            disabled={saving}
            value={data.discountLabel}
            onChange={(event) =>
              updateField(
                'discountLabel',
                event.target.value
              )
            }
            placeholder="FESTIVAL OFFER"
            className={fieldClass}
          />
        </div>

        <div className="md:col-span-2">
          <label
            htmlFor={`${formId}-description`}
            className={labelClass}
          >
            DESCRIPTION
          </label>

          <textarea
            id={`${formId}-description`}
            rows={3}
            maxLength={5000}
            disabled={saving}
            value={data.description}
            onChange={(event) =>
              updateField(
                'description',
                event.target.value
              )
            }
            placeholder="Campaign details and internal notes..."
            className={fieldClass}
          />
        </div>

      </div>

      {/* CAMPAIGN SCHEDULE */}

      <div className="space-y-4 rounded-lg border border-gray-200 bg-gray-50 p-4">

        <div className="flex items-center gap-2">
          <CalendarDays
            size={18}
            className="text-[#977447]"
          />

          <h3 className="text-sm font-semibold">
            Campaign Schedule
          </h3>
        </div>

        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

          <div>
            <label
              htmlFor={`${formId}-start`}
              className={labelClass}
            >
              START DATE & TIME (IST)
            </label>

            <input
              id={`${formId}-start`}
              type="datetime-local"
              step={1}
              disabled={saving}
              value={data.startsAt}
              onChange={(event) =>
                updateField(
                  'startsAt',
                  event.target.value
                )
              }
              className={fieldClass}
            />

            <p className="mt-2 text-xs text-gray-500">
              Leave blank to start immediately.
            </p>
          </div>

          <div>
            <label
              htmlFor={`${formId}-end`}
              className={labelClass}
            >
              END DATE & TIME (IST)
            </label>

            <input
              id={`${formId}-end`}
              type="datetime-local"
              step={1}
              disabled={saving}
              value={data.endsAt}
              min={data.startsAt || undefined}
              onChange={(event) =>
                updateField(
                  'endsAt',
                  event.target.value
                )
              }
              className={fieldClass}
            />

            <p className="mt-2 text-xs text-gray-500">
              Leave blank for no automatic expiry.
            </p>
          </div>

        </div>

        {dateInvalid && (
          <p
            role="alert"
            className="text-xs font-medium text-red-600"
          >
            End date cannot be before start date.
          </p>
        )}

      </div>

      {/* PRODUCT SELECTION */}

      <div className="space-y-4 rounded-lg border border-gray-200 p-4">

        <div className="flex flex-wrap items-center justify-between gap-3">

          <div className="flex items-center gap-2">
            <Package
              size={19}
              className="text-[#977447]"
            />

            <h3 className="text-sm font-semibold">
              Assign Products
            </h3>
          </div>

          <span className="rounded-md bg-[#f5efe6] px-3 py-1 text-xs font-semibold text-[#977447]">
            {data.productIds.length} Selected
          </span>

        </div>

        {/* PRODUCT SEARCH */}

        <div className="relative">
          <Search
            size={16}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />

          <input
            type="search"
            aria-label="Search campaign products"
            disabled={saving}
            value={productSearch}
            onChange={(event) =>
              setProductSearch(event.target.value)
            }
            placeholder="Search product name or SKU..."
            className={`${fieldClass} pl-10`}
          />
        </div>

        {/* SELECTION ACTIONS */}

        <div className="flex flex-wrap items-center gap-3">

          <button
            type="button"
            disabled={saving || visibleProducts.length === 0}
            onClick={selectVisibleProducts}
            className={secondaryButton}
          >
            SELECT SHOWN PRODUCTS
          </button>

          <button
            type="button"
            disabled={
              saving ||
              data.productIds.length === 0
            }
            onClick={() =>
              updateField('productIds', [])
            }
            className={secondaryButton}
          >
            CLEAR SELECTION
          </button>

        </div>

        {/* PRODUCT OPTIONS */}

        <div className="max-h-80 overflow-y-auto rounded-md border border-gray-200">

          {visibleProducts.length === 0 && (
            <p className="p-6 text-center text-sm text-gray-500">
              No matching products found.
            </p>
          )}

          {visibleProducts.map((product) => {
            const selected =
              selectedIds.has(product.id);

            return (
              <label
                key={product.id}
                className={`flex cursor-pointer items-start gap-3 border-b border-gray-100 p-3 last:border-b-0 ${
                  selected
                    ? 'bg-[#faf9f6]'
                    : 'hover:bg-gray-50'
                }`}
              >

                <input
                  type="checkbox"
                  checked={selected}
                  disabled={
                    saving ||
                    (
                      !selected &&
                      data.productIds.length >= 1000
                    )
                  }
                  onChange={() =>
                    toggleProduct(product.id)
                  }
                  className="mt-1 h-4 w-4 shrink-0 accent-black"
                />

                <div className="min-w-0 flex-1">

                  <p className="break-words text-sm font-semibold text-gray-800">
                    {product.name}
                  </p>

                  <div className="mt-1 flex flex-wrap gap-2 text-xs text-gray-500">

                    {product.sku && (
                      <span>
                        SKU: {product.sku}
                      </span>
                    )}

                    <span>
                      {product.status.replaceAll('_', ' ')}
                    </span>

                  </div>

                </div>

                <div className="shrink-0 text-right">

                  <p className="text-xs font-semibold text-gray-800">
                    {formatPrice(product.priceInPaise)}
                  </p>

                  {product.originalPriceInPaise !== null &&
                    product.originalPriceInPaise >
                    product.priceInPaise && (
                      <p className="mt-1 text-[10px] text-gray-400 line-through">
                        {formatPrice(
                          product.originalPriceInPaise
                        )}
                      </p>
                    )}

                </div>

              </label>
            );
          })}

        </div>

        {data.productIds.length === 0 && (
          <p className="text-xs text-amber-700">
            No products selected. This campaign will
            not appear on any product until products
            are assigned.
          </p>
        )}

      </div>

      {/* CAMPAIGN ACTIVATION */}

      <label className="flex cursor-pointer items-start gap-3 rounded-lg border border-gray-200 p-4">

        <input
          type="checkbox"
          checked={data.isActive}
          disabled={saving}
          onChange={(event) =>
            updateField(
              'isActive',
              event.target.checked
            )
          }
          className="mt-1 h-4 w-4 accent-black"
        />

        <div>

          <p className="text-sm font-semibold">
            Enable Campaign
          </p>

          <p className="mt-1 text-xs leading-relaxed text-gray-500">
            Campaign will become effective when its
            scheduled start time is reached.
          </p>

        </div>

      </label>

      {/* PRICE INFORMATION */}

      <div className="flex items-start gap-3 rounded-md border border-blue-200 bg-blue-50 p-4 text-xs leading-relaxed text-blue-800">

        <Info
          size={18}
          className="shrink-0"
        />

        <p>
          Promotional campaigns only control the
          product badge. Product prices and MRP
          remain unchanged. Ensure the promotional
          label accurately describes the real offer.
        </p>

      </div>

      {/* FORM ACTIONS */}

      <div className="flex flex-wrap gap-3 border-t border-gray-100 pt-4">

        <button
          type="submit"
          disabled={
            saving ||
            !data.name.trim() ||
            dateInvalid
          }
          className={primaryButton}
        >

          {saving
            ? <Loader2 size={16} className="animate-spin" />
            : <Save size={16} />}

          {saving
            ? 'SAVING...'
            : editing
              ? 'SAVE CHANGES'
              : 'CREATE CAMPAIGN'}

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
// MAIN DISCOUNT COMPONENT
// ==========================================

export default function DiscountList({
  initialCampaigns,
  products,
  canManage,
  serverNow,
}: DiscountListProps) {
  const router = useRouter();

  const requestLock = useRef(false);

  const [refreshing, startTransition] =
    useTransition();

  const [now, setNow] =
    useState(() => Date.parse(serverNow));

  const [search, setSearch] =
    useState('');

  const [filter, setFilter] =
    useState<FilterType>('ALL');

  const [expandedId, setExpandedId] =
    useState<string | null>(null);

  const [formMode, setFormMode] =
    useState<'add' | 'edit' | null>(null);

  const [editingId, setEditingId] =
    useState<string | null>(null);

  const [deletingId, setDeletingId] =
    useState<string | null>(null);

  const [formData, setFormData] =
    useState<CampaignFormData>({
      ...emptyForm,
      productIds: [],
    });

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState('');

  const [success, setSuccess] =
    useState('');

  const busy = saving || refreshing;

  // UPDATE DISPLAYED CAMPAIGN STATUS

  useEffect(() => {
    const initialServerTime = Date.parse(serverNow);
    const initialClientTime = Date.now();

    const tick = () => {
      setNow(
        initialServerTime +
        (Date.now() - initialClientTime)
      );
    };

    tick();

    const interval = window.setInterval(
      tick,
      30000
    );

    return () => {
      window.clearInterval(interval);
    };
  }, [serverNow]);

  // PRODUCT LOOKUP

  const productLookup = useMemo(
    () => new Map(
      products.map((product) => [
        product.id,
        product,
      ])
    ),
    [products]
  );

  // CAMPAIGN STATISTICS

  const total = initialCampaigns.length;

  const active = initialCampaigns.filter(
    (campaign) =>
      getCampaignStatus(campaign, now) === 'ACTIVE'
  ).length;

  const scheduled = initialCampaigns.filter(
    (campaign) =>
      getCampaignStatus(campaign, now) === 'SCHEDULED'
  ).length;

  const expired = initialCampaigns.filter(
    (campaign) =>
      getCampaignStatus(campaign, now) === 'EXPIRED'
  ).length;

  const inactive = total - active - scheduled - expired;

  const stats = [
    { label: 'Total Campaigns', value: total },
    { label: 'Active', value: active },
    { label: 'Scheduled', value: scheduled },
    { label: 'Expired', value: expired },
    { label: 'Inactive', value: inactive },
  ];

  // SEARCH AND FILTER

  const visibleCampaigns =
    initialCampaigns.filter((campaign) => {
      const term = search.trim().toLowerCase();

      const matchesSearch =
        !term ||
        campaign.name
          .toLowerCase()
          .includes(term) ||
        (campaign.discountLabel ?? '')
          .toLowerCase()
          .includes(term);

      const status =
        getCampaignStatus(campaign, now);

      return (
        matchesSearch &&
        (
          filter === 'ALL' ||
          filter === status
        )
      );
    });

  // CLOSE FORM

  function closeForm() {
    setFormMode(null);
    setEditingId(null);
    setDeletingId(null);

    setFormData({
      ...emptyForm,
      productIds: [],
    });

    setError('');
  }

  // CREATE CAMPAIGN FORM

  function openAddForm() {
    if (!canManage || busy || requestLock.current) {
      return;
    }

    closeForm();

    setSuccess('');
    setFormMode('add');
  }

  // EDIT CAMPAIGN FORM

  function openEditForm(
    campaign: DiscountCampaign
  ) {
    if (!canManage || busy || requestLock.current) {
      return;
    }

    setFormMode('edit');
    setEditingId(campaign.id);
    setDeletingId(null);
    setError('');
    setSuccess('');

    setFormData({
      name: campaign.name,

      description:
        campaign.description ?? '',

      discountLabel:
        campaign.discountLabel ?? '',

      isActive:
        campaign.isActive,

      startsAt:
        toISTInput(campaign.startsAt),

      endsAt:
        toISTInput(campaign.endsAt),

      productIds:
        [...campaign.productIds],
    });
  }

  // PROTECTED API REQUEST

  async function request(
    endpoint: string,

    method:
      | 'POST'
      | 'PUT'
      | 'PATCH'
      | 'DELETE',

    payload?: Record<string, unknown>
  ): Promise<boolean> {
    if (!canManage || busy || requestLock.current) {
      return false;
    }

    requestLock.current = true;

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(endpoint, {
        method,

        credentials: 'same-origin',

        cache: 'no-store',

        ...(payload
          ? {
              headers: {
                'Content-Type': 'application/json',
              },

              body: JSON.stringify(payload),
            }
          : {}),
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

      if (!response.ok || !result?.success) {
        throw new Error(
          typeof result?.error === 'string'
            ? result.error
            : 'Campaign request failed.'
        );
      }

      setSuccess(
        typeof result.message === 'string'
          ? result.message
          : 'Campaign updated successfully.'
      );

      startTransition(() => {
        router.refresh();
      });

      return true;

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to complete campaign request.'
      );

      return false;

    } finally {
      requestLock.current = false;
      setSaving(false);
    }
  }

  // CREATE OR UPDATE CAMPAIGN

  async function saveCampaign(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!canManage || busy || !formMode) {
      return;
    }

    if (!formData.name.trim()) {
      setError('Campaign name is required.');
      return;
    }

    if (
      formData.productIds.length > 1000 ||
      formData.productIds.some(
        (id) => !productLookup.has(id)
      )
    ) {
      setError(
        'One or more selected products are invalid.'
      );
      return;
    }

    try {
      const original = initialCampaigns.find(
        (campaign) => campaign.id === editingId
      );

      if (formMode === 'edit' && !original) {
        throw new Error(
          'Campaign no longer exists. Refresh the page.'
        );
      }

      // PRESERVE EXISTING TIMESTAMPS
      // WHEN DATE FIELDS WERE NOT CHANGED

      const startsAt =
        original &&
        formData.startsAt ===
          toISTInput(original.startsAt)
          ? original.startsAt
          : toUTCDate(formData.startsAt);

      const endsAt =
        original &&
        formData.endsAt ===
          toISTInput(original.endsAt)
          ? original.endsAt
          : toUTCDate(formData.endsAt);

      if (
        startsAt &&
        endsAt &&
        Date.parse(endsAt) < Date.parse(startsAt)
      ) {
        throw new Error(
          'End date cannot be before start date.'
        );
      }

      const payload = {
        name: formData.name.trim(),

        description:
          formData.description.trim() || null,

        discountLabel:
          formData.discountLabel.trim() || null,

        isActive: formData.isActive,

        startsAt,
        endsAt,

        productIds: [
          ...new Set(formData.productIds),
        ],
      };

      const endpoint =
        formMode === 'edit'
          ? `/api/admin/discounts/${encodeURIComponent(editingId!)}`
          : '/api/admin/discounts';

      const saved = await request(
        endpoint,

        formMode === 'edit'
          ? 'PUT'
          : 'POST',

        payload
      );

      if (saved) {
        closeForm();
      }

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Invalid campaign information.'
      );
    }
  }

  // ACTIVATE / DEACTIVATE

  async function toggleCampaign(
    campaign: DiscountCampaign
  ) {
    await request(
      `/api/admin/discounts/${encodeURIComponent(campaign.id)}`,
      'PATCH',
      {
        isActive: !campaign.isActive,
      }
    );
  }

  // DELETE CAMPAIGN

  async function deleteCampaign(id: string) {
    if (deletingId !== id) return;

    const deleted = await request(
      `/api/admin/discounts/${encodeURIComponent(id)}`,
      'DELETE'
    );

    if (deleted) {
      setDeletingId(null);

      if (expandedId === id) {
        setExpandedId(null);
      }
    }
  }

  // ==========================================
  // RENDER DISCOUNT MANAGEMENT
  // ==========================================

  return (
    <div className="w-full min-w-0 space-y-5">

      {/* STATISTICS */}

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">

        {stats.map((stat) => (
          <div
            key={stat.label}
            className="rounded-lg border border-gray-200 bg-white p-4"
          >

            <p className="text-[10px] font-semibold uppercase tracking-wider text-gray-500">
              {stat.label}
            </p>

            <p className="mt-2 text-2xl font-bold text-gray-900">
              {stat.value}
            </p>

          </div>
        ))}

      </div>

      {/* SEARCH AND ADD */}

      <div className="flex flex-col gap-3 sm:flex-row">

        <div className="relative flex-1">

          <Search
            size={18}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
          />

          <input
            type="search"
            aria-label="Search campaigns"
            value={search}
            onChange={(event) =>
              setSearch(event.target.value)
            }
            placeholder="Search promotional campaigns..."
            className={`${fieldClass} pl-10`}
          />

        </div>

        {canManage && (
          <button
            type="button"
            disabled={busy}
            onClick={() =>
              formMode === 'add'
                ? closeForm()
                : openAddForm()
            }
            className={primaryButton}
          >

            {formMode === 'add'
              ? <X size={16} />
              : <Plus size={16} />}

            {formMode === 'add'
              ? 'CANCEL'
              : 'ADD CAMPAIGN'}

          </button>
        )}

      </div>

      {/* FILTERS */}

      <div
        role="group"
        aria-label="Filter campaign status"
        className="flex flex-wrap gap-2"
      >

        {(
          [
            'ALL',
            'ACTIVE',
            'SCHEDULED',
            'EXPIRED',
            'INACTIVE',
          ] as FilterType[]
        ).map((item) => (
          <button
            key={item}
            type="button"
            aria-pressed={filter === item}
            onClick={() => setFilter(item)}
            className={`rounded-md border px-3 py-2 text-xs font-semibold ${
              filter === item
                ? 'border-black bg-black text-white'
                : 'border-gray-200 bg-white text-gray-600 hover:bg-gray-50'
            }`}
          >
            {item}
          </button>
        ))}

      </div>

      {/* ERRORS */}

      {error && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle
            size={18}
            className="shrink-0"
          />

          <p>{error}</p>
        </div>
      )}

      {/* SUCCESS MESSAGE */}

      {success && (
        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >

          <CheckCircle2
            size={18}
            className="shrink-0"
          />

          <p className="flex-1">
            {success}
          </p>

          <button
            type="button"
            aria-label="Dismiss message"
            onClick={() => setSuccess('')}
          >
            <X size={16} />
          </button>

        </div>
      )}

      {/* ADD / EDIT CAMPAIGN FORM */}

      {canManage && formMode && (
        <CampaignForm
          key={editingId ?? 'new'}
          data={formData}
          products={products}
          editing={formMode === 'edit'}
          saving={busy}
          onChange={setFormData}
          onSubmit={saveCampaign}
          onCancel={closeForm}
        />
      )}

      {/* EMPTY STATE */}

      {visibleCampaigns.length === 0 && (
        <div className="rounded-lg border border-gray-200 bg-white px-5 py-12 text-center">

          <Tag
            size={30}
            className="mx-auto text-gray-400"
          />

          <p className="mt-4 text-sm font-semibold text-gray-800">
            No promotional campaigns found.
          </p>

          <p className="mt-2 text-xs text-gray-500">
            Create a campaign or change your search filters.
          </p>

        </div>
      )}

      {/* CAMPAIGN LIST */}

      <div className="space-y-3">

        {visibleCampaigns.map((campaign) => {
          const status =
            getCampaignStatus(campaign, now);

          const expanded =
            expandedId === campaign.id;

          return (
            <section
              key={campaign.id}
              className="overflow-hidden rounded-lg border border-gray-200 bg-white"
            >

              {/* CAMPAIGN HEADER */}

              <button
                type="button"
                aria-expanded={expanded}
                onClick={() =>
                  setExpandedId(
                    expanded ? null : campaign.id
                  )
                }
                className="flex w-full min-w-0 items-center gap-3 p-4 text-left hover:bg-gray-50"
              >

                <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg bg-[#f5efe6]">

                  <Tag
                    size={21}
                    className="text-[#977447]"
                  />

                </div>

                <div className="min-w-0 flex-1">

                  <p className="break-words text-sm font-semibold text-gray-900">
                    {campaign.name}
                  </p>

                  <div className="mt-2 flex flex-wrap items-center gap-2">

                    <span
                      className={`rounded px-2 py-1 text-[10px] font-bold ${getStatusClass(status)}`}
                    >
                      {status}
                    </span>

                    <span className="text-xs text-gray-500">
                      {campaign.productIds.length} Products
                    </span>

                  </div>

                  {campaign.discountLabel && (
                    <p className="mt-2 break-words text-xs font-medium text-[#977447]">
                      {campaign.discountLabel}
                    </p>
                  )}

                </div>

                {expanded
                  ? <ChevronUp size={19} />
                  : <ChevronDown size={19} />}

              </button>

              {/* EXPANDED CAMPAIGN */}

              {expanded && (
                <div className="space-y-4 border-t border-gray-200 bg-gray-50/50 p-4">

                  {campaign.description && (
                    <p className="whitespace-pre-wrap break-words text-sm text-gray-600">
                      {campaign.description}
                    </p>
                  )}

                  {/* CAMPAIGN SCHEDULE */}

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">

                    <div className="rounded-md border border-gray-200 bg-white p-3">

                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <Clock size={14} />
                        START DATE
                      </div>

                      <p className="mt-2 text-sm font-medium">
                        {formatDate(
                          campaign.startsAt,
                          'Immediately'
                        )}
                      </p>

                    </div>

                    <div className="rounded-md border border-gray-200 bg-white p-3">

                      <div className="flex items-center gap-2 text-xs text-gray-500">
                        <CalendarDays size={14} />
                        END DATE
                      </div>

                      <p className="mt-2 text-sm font-medium">
                        {formatDate(
                          campaign.endsAt,
                          'No expiry'
                        )}
                      </p>

                    </div>

                  </div>

                  {/* ASSIGNED PRODUCTS */}

                  <div className="rounded-md border border-gray-200 bg-white p-4">

                    <h3 className="mb-3 text-sm font-semibold">
                      Assigned Products
                      ({campaign.productIds.length})
                    </h3>

                    {campaign.productIds.length === 0 ? (
                      <p className="text-xs text-gray-500">
                        No products assigned.
                        This campaign has no public effect.
                      </p>
                    ) : (
                      <div className="max-h-56 space-y-2 overflow-y-auto">

                        {campaign.productIds.map((id) => {
                          const product =
                            productLookup.get(id);

                          if (!product) return null;

                          return (
                            <div
                              key={id}
                              className="flex items-center gap-2 border-b border-gray-100 py-2 last:border-0"
                            >

                              <Package
                                size={15}
                                className="shrink-0 text-gray-400"
                              />

                              <span className="min-w-0 flex-1 break-words text-sm text-gray-700">
                                {product.name}
                              </span>

                              <span className="text-[10px] text-gray-500">
                                {product.status.replaceAll('_', ' ')}
                              </span>

                            </div>
                          );
                        })}

                      </div>
                    )}

                  </div>

                  {/* CAMPAIGN ACTIONS */}

                  {canManage ? (
                    <div className="flex flex-wrap gap-2">

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          toggleCampaign(campaign)
                        }
                        className={secondaryButton}
                      >
                        <Power size={15} />

                        {campaign.isActive
                          ? 'DISABLE'
                          : 'ENABLE'}
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() =>
                          openEditForm(campaign)
                        }
                        className={secondaryButton}
                      >
                        <Edit2 size={15} />
                        EDIT
                      </button>

                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setDeletingId(campaign.id);
                          setError('');
                        }}
                        className="inline-flex items-center gap-2 rounded-md border border-red-200 bg-white px-4 py-3 text-xs font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50"
                      >
                        <Trash2 size={15} />
                        DELETE
                      </button>

                    </div>
                  ) : (
                    <div className="flex items-center gap-2 text-xs text-gray-500">
                      <Eye size={15} />
                      View only
                    </div>
                  )}

                  {/* DELETE CONFIRMATION */}

                  {canManage &&
                    deletingId === campaign.id && (
                      <div className="space-y-3 rounded-md border border-red-200 bg-red-50 p-4">

                        <p className="text-sm font-semibold text-red-800">
                          Delete {campaign.name}?
                        </p>

                        <p className="text-xs text-red-700">
                          Only the campaign and its product
                          assignments will be removed.
                          Products and prices will remain
                          unchanged.
                        </p>

                        <div className="flex flex-wrap gap-2">

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              deleteCampaign(campaign.id)
                            }
                            className="rounded-md bg-red-600 px-4 py-2 text-xs font-bold text-white disabled:opacity-50"
                          >
                            CONFIRM DELETE
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              setDeletingId(null)
                            }
                            className={secondaryButton}
                          >
                            CANCEL
                          </button>

                        </div>

                      </div>
                    )}

                </div>
              )}

            </section>
          );
        })}

      </div>

      {refreshing && (
        <p
          role="status"
          className="flex items-center justify-center gap-2 text-xs text-gray-500"
        >
          <Loader2
            size={15}
            className="animate-spin"
          />

          Refreshing campaigns...
        </p>
      )}

    </div>
  );
}