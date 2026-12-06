'use client';

import {
  useRef,
  useState,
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
} from 'lucide-react';

// PRODUCT OPTIONS

interface ProductOption {
  id: string;
  name: string;
  sku: string | null;
  status: string;
}

// MARKETPLACE DATA
// SAVED URL IS INTENTIONALLY EXCLUDED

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

// COMPONENT PROPS

interface MarketplaceListProps {
  initialMarketplaces: Marketplace[];
  products: ProductOption[];
  canManage: boolean;
}

// FORM FIELDS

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

// FIELD STYLES

const fieldClass =
  'w-full min-w-0 rounded-md border border-gray-300 bg-white px-3 py-3 text-sm outline-none transition focus:border-black disabled:bg-gray-100';

const labelClass =
  'mb-2 block text-xs font-bold tracking-wider text-gray-600';

const primaryButton =
  'inline-flex items-center justify-center gap-2 rounded-md bg-black px-4 py-3 text-xs font-bold tracking-wider text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50';

const secondaryButton =
  'inline-flex items-center justify-center gap-2 rounded-md border border-gray-300 px-4 py-3 text-xs font-semibold text-gray-600 transition hover:bg-gray-50 disabled:opacity-50';

// MARKETPLACE FORM PROPS

interface MarketplaceFormProps {
  data: Fields;

  onChange: (value: Fields) => void;

  products: ProductOption[];

  editing: boolean;

  saving: boolean;

  onSubmit: (event: FormEvent<HTMLFormElement>) => void;

  onCancel: () => void;
}

// MARKETPLACE FORM

function MarketplaceForm({
  data,
  onChange,
  products,
  editing,
  saving,
  onSubmit,
  onCancel,
}: MarketplaceFormProps) {

  function updateField(
    key: keyof Fields,
    value: string
  ) {
    onChange({
      ...data,

      [key]: value,
    });
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-5"
    >

      {/* MANDATORY PRODUCT SELECTION */}

      <div>

        <label className={labelClass}>

          SELECT PRODUCT
          <span className="ml-1 text-red-600">*</span>

          <select
            required
            value={data.productId}
            disabled={saving}
            onChange={(event) =>
              updateField(
                'productId',
                event.target.value
              )
            }
            className={`${fieldClass} mt-2 font-normal tracking-normal`}
          >

            <option
              value=""
              disabled
            >
              Select a product
            </option>

            {products.map((product) => (
              <option
                key={product.id}
                value={product.id}
              >
                {product.name}
                {product.sku
                  ? ` — ${product.sku}`
                  : ''}
                {' — '}
                {product.status.replaceAll('_', ' ')}
              </option>
            ))}

          </select>

        </label>

        <p className="mt-2 text-xs leading-relaxed text-gray-500">
          This marketplace link will appear only
          for the selected product.
        </p>

        {products.length === 0 && (
          <p className="mt-2 text-xs font-medium text-red-600">
            No products found. Add a product
            before creating a marketplace link.
          </p>
        )}

      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">

        {/* MARKETPLACE NAME */}

        <div>
          <label className={labelClass}>

            MARKETPLACE NAME
            <span className="ml-1 text-red-600">*</span>

            <input
              type="text"
              required
              maxLength={150}
              value={data.name}
              disabled={saving}
              onChange={(event) =>
                updateField(
                  'name',
                  event.target.value
                )
              }
              placeholder="Amazon India"
              className={`${fieldClass} mt-2 font-normal tracking-normal`}
            />

          </label>
        </div>

        {/* BADGE TEXT */}

        <div>
          <label className={labelClass}>

            TAG NAME

            <input
              type="text"
              maxLength={100}
              value={data.badgeText}
              disabled={saving}
              onChange={(event) =>
                updateField(
                  'badgeText',
                  event.target.value
                )
              }
              placeholder="OFFICIAL STORE"
              className={`${fieldClass} mt-2 font-normal tracking-normal`}
            />

          </label>
        </div>

        {/* TAGLINE */}

        <div className="md:col-span-2">
          <label className={labelClass}>

            TAGLINE

            <input
              type="text"
              maxLength={500}
              value={data.tagline}
              disabled={saving}
              onChange={(event) =>
                updateField(
                  'tagline',
                  event.target.value
                )
              }
              placeholder="Shop on Amazon"
              className={`${fieldClass} mt-2 font-normal tracking-normal`}
            />

          </label>
        </div>

        {/* MARKETPLACE LINK */}

        <div className="md:col-span-2">

          <label className={labelClass}>

            {editing
              ? 'REPLACE MARKETPLACE LINK'
              : 'MARKETPLACE LINK (HTTPS)'}

            {!editing && (
              <span className="ml-1 text-red-600">*</span>
            )}

            <input
              type="url"
              required={!editing}
              autoComplete="off"
              spellCheck={false}
              maxLength={2048}
              value={data.url}
              disabled={saving}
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
              className={`${fieldClass} mt-2 font-normal tracking-normal`}
            />

          </label>

          <div className="mt-2 flex items-start gap-2 text-xs text-gray-500">

            <LockKeyhole
              size={14}
              className="mt-0.5 shrink-0"
            />

            <p>
              {editing

                ? 'The saved link is hidden. Enter a new link only if you want to replace it.'

                : 'The link will be saved in the database and will not be displayed in the admin marketplace list.'}
            </p>

          </div>

        </div>

      </div>

      {/* FORM ACTIONS */}

      <div className="flex flex-wrap items-center gap-3 border-t border-gray-100 pt-5">

        <button
          type="submit"
          disabled={
            saving ||
            !data.productId ||
            !data.name.trim() ||
            (!editing && !data.url.trim()) ||
            products.length === 0
          }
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

// MAIN MARKETPLACE COMPONENT

export default function MarketplaceList({
  initialMarketplaces,
  products,
  canManage,
}: MarketplaceListProps) {

  const router = useRouter();

  const requestLock = useRef(false);

  const [adding, setAdding] =
    useState(false);

  const [editingId, setEditingId] =
    useState<string | null>(null);

  const [data, setData] =
    useState<Fields>({ ...emptyFields });

  const [saving, setSaving] =
    useState(false);

  const [error, setError] =
    useState('');

  const [success, setSuccess] =
    useState('');

  const [search, setSearch] =
    useState('');

  // SEARCH MARKETPLACES BY PRODUCT OR NAME

  const searchTerm =
    search.trim().toLowerCase();

  const visibleMarketplaces =
    initialMarketplaces.filter(
      (marketplace) =>
        !searchTerm ||

        marketplace.name
          .toLowerCase()
          .includes(searchTerm) ||

        marketplace.product.name
          .toLowerCase()
          .includes(searchTerm)
    );

  // CLEAR FORM

  function closeForm() {
    setAdding(false);
    setEditingId(null);
    setData({ ...emptyFields });
    setError('');
  }

  // OPEN NEW FORM

  function openAddForm() {
    if (!canManage || requestLock.current) {
      return;
    }

    setEditingId(null);
    setData({ ...emptyFields });
    setError('');
    setSuccess('');
    setAdding(true);
  }

  // OPEN EDIT FORM
  // NEVER PREFILL SAVED URL

  function openEditForm(
    marketplace: Marketplace
  ) {
    if (!canManage || requestLock.current) {
      return;
    }

    setAdding(false);

    setEditingId(marketplace.id);

    setData({
      productId: marketplace.productId,

      name: marketplace.name,

      badgeText: marketplace.badgeText ?? '',

      tagline: marketplace.tagline ?? '',

      url: '',
    });

    setError('');
    setSuccess('');
  }

  // SEND PROTECTED API REQUEST

  async function request(
    url: string,

    method:
      | 'POST'
      | 'PUT'
      | 'PATCH'
      | 'DELETE',

    payload?: Record<string, unknown>
  ): Promise<boolean> {

    if (
      !canManage ||
      requestLock.current
    ) {
      return false;
    }

    requestLock.current = true;

    setSaving(true);
    setError('');
    setSuccess('');

    try {
      const response = await fetch(url, {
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
          'You do not have permission to perform this action.'
        );
      }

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

      setSuccess(
        typeof result.message === 'string'

          ? result.message

          : 'Marketplace updated successfully.'
      );

      router.refresh();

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

  // CREATE OR EDIT MARKETPLACE

  async function saveMarketplace(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError('');

    if (!data.productId) {
      setError(
        'Please select a product first.'
      );

      return;
    }

    const productExists =
      products.some(
        (product) =>
          product.id === data.productId
      );

    if (!productExists) {
      setError(
        'Selected product is no longer available.'
      );

      return;
    }

    if (!data.name.trim()) {
      setError(
        'Marketplace name is required.'
      );

      return;
    }

    const name = data.name.trim();

    const url = data.url.trim();

    if (!editingId && !url) {
      setError(
        'Marketplace link is required.'
      );

      return;
    }

    if (url) {
      try {
        const parsed = new URL(url);

        if (
          parsed.protocol !== 'https:' ||
          !parsed.hostname ||
          parsed.username ||
          parsed.password
        ) {
          throw new Error();
        }

      } catch {
        setError(
          'Please enter a valid HTTPS marketplace link.'
        );

        return;
      }
    }

    const payload = {
      productId: data.productId,

      name,

      badgeText:
        data.badgeText.trim() || null,

      tagline:
        data.tagline.trim() || null,

      ...(url
        ? { url }
        : {}),
    };

    const endpoint = editingId

      ? `/api/admin/marketplaces/${encodeURIComponent(editingId)}`

      : '/api/admin/marketplaces';

    const saved = await request(
      endpoint,

      editingId ? 'PUT' : 'POST',

      payload
    );

    if (saved) {
      closeForm();
    }
  }

  // TOGGLE MARKETPLACE STATUS

  async function toggleMarketplace(
    marketplace: Marketplace
  ) {
    await request(
      `/api/admin/marketplaces/${encodeURIComponent(marketplace.id)}`,

      'PATCH',

      {
        isActive: !marketplace.isActive,
      }
    );
  }

  // DELETE INDIVIDUAL MARKETPLACE

  async function deleteMarketplace(
    marketplace: Marketplace
  ) {
    if (!canManage) return;

    const confirmed = window.confirm(
      `Remove ${marketplace.name} from ${marketplace.product.name}?\n\n` +
      'This will not affect any other product.'
    );

    if (!confirmed) {
      return;
    }

    const deleted = await request(
      `/api/admin/marketplaces/${encodeURIComponent(marketplace.id)}`,

      'DELETE'
    );

    if (
      deleted &&
      editingId === marketplace.id
    ) {
      closeForm();
    }
  }

  return (
    <div className="w-full min-w-0 space-y-5">

      {/* SEARCH AND ADD BUTTON */}

      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">

        <input
          type="search"
          aria-label="Search marketplaces"
          value={search}
          onChange={(event) =>
            setSearch(event.target.value)
          }
          placeholder="Search by product or marketplace..."
          className={`${fieldClass} sm:max-w-sm`}
        />

        {canManage && (
          <button
            type="button"
            disabled={
              saving ||
              products.length === 0
            }
            onClick={() => {
              if (adding) {
                closeForm();
              } else {
                openAddForm();
              }
            }}
            className={primaryButton}
          >

            {adding ? (
              <X size={16} />
            ) : (
              <Plus size={16} />
            )}

            {adding
              ? 'CANCEL'
              : 'ADD MARKETPLACE'}

          </button>
        )}

      </div>

      {/* NO PRODUCTS AVAILABLE */}

      {canManage && products.length === 0 && (
        <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
          No products are available. Add a product
          in the Products section first.
        </div>
      )}

      {/* ERROR MESSAGE */}

      {error && (
        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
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

          {success}

        </div>
      )}

      {/* ADD MARKETPLACE FORM */}

      {canManage && adding && (
        <div className="rounded-lg border border-gray-200 bg-white p-5 sm:p-6">

          <h2 className="mb-1 text-lg font-semibold text-gray-900">
            Add Marketplace
          </h2>

          <p className="mb-5 text-xs text-gray-500">
            Assign a purchase link to a specific product.
          </p>

          <MarketplaceForm
            data={data}
            onChange={setData}
            products={products}
            editing={false}
            saving={saving}
            onSubmit={saveMarketplace}
            onCancel={closeForm}
          />

        </div>
      )}

      {/* EMPTY STATE */}

      {visibleMarketplaces.length === 0 && (
        <div className="rounded-lg border border-gray-200 bg-white px-5 py-12 text-center">

          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-full bg-gray-100">

            <ShoppingBag
              size={25}
              className="text-gray-400"
            />

          </div>

          <h3 className="mt-4 text-sm font-semibold text-gray-900">

            {searchTerm

              ? 'No matching marketplaces found.'

              : 'No marketplace links added yet.'}

          </h3>

          <p className="mt-2 text-xs leading-relaxed text-gray-500">
            Marketplace links will appear here after
            they are assigned to a product.
          </p>

        </div>
      )}

      {/* SAVED MARKETPLACE LIST */}

      <div className="space-y-3">

        {visibleMarketplaces.map((marketplace) => (
          <div
            key={marketplace.id}
            className="rounded-lg border border-gray-200 bg-white p-4 sm:p-5"
          >

            {/* EDIT MODE */}

            {canManage &&
            editingId === marketplace.id ? (

              <div>

                <h3 className="mb-5 font-semibold text-gray-900">
                  Edit Marketplace
                </h3>

                <MarketplaceForm
                  data={data}
                  onChange={setData}
                  products={products}
                  editing={true}
                  saving={saving}
                  onSubmit={saveMarketplace}
                  onCancel={closeForm}
                />

              </div>

            ) : (

              <div className="flex flex-wrap items-start gap-4">

                {/* MARKETPLACE ICON */}

                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-gray-200 bg-gray-50">

                  <ShoppingBag
                    size={23}
                    className="text-[#977447]"
                  />

                </div>

                {/* MARKETPLACE DETAILS */}

                <div className="min-w-0 flex-1">

                  <div className="flex flex-wrap items-center gap-2">

                    <h3 className="break-words text-sm font-semibold text-gray-900">
                      {marketplace.name}
                    </h3>

                    {marketplace.badgeText && (
                      <span className="rounded bg-[#f5efe6] px-2 py-1 text-[10px] font-bold text-[#977447]">
                        {marketplace.badgeText}
                      </span>
                    )}

                  </div>

                  {/* ASSIGNED PRODUCT */}

                  <div className="mt-2 flex items-start gap-2">

                    <Package
                      size={15}
                      className="mt-0.5 shrink-0 text-gray-500"
                    />

                    <p className="break-words text-sm font-medium text-gray-700">
                      Product: {marketplace.product.name}
                    </p>

                  </div>

                  {/* MARKETPLACE TAGLINE */}

                  {marketplace.tagline && (
                    <p className="mt-2 break-words text-xs text-gray-500">
                      {marketplace.tagline}
                    </p>
                  )}

                  {/* LINK CONFIGURATION STATUS */}
                  {/* NEVER DISPLAY SAVED URL */}

                  <div className="mt-3 flex flex-wrap items-center gap-3">

                    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-green-700">

                      <CheckCircle2 size={14} />

                      Link configured

                    </span>

                    <span
                      className={`rounded px-2 py-1 text-[10px] font-bold ${
                        marketplace.isActive

                          ? 'bg-green-100 text-green-700'

                          : 'bg-gray-100 text-gray-500'
                      }`}
                    >
                      {marketplace.isActive
                        ? 'ACTIVE'
                        : 'INACTIVE'}
                    </span>

                    <span className="text-[10px] text-gray-500">
                      Product: {marketplace.product.status.replaceAll('_', ' ')}
                    </span>

                  </div>

                </div>

                {/* ADMIN ACTIONS */}

                {canManage ? (

                  <div className="flex shrink-0 items-center gap-1">

                    <button
                      type="button"
                      disabled={saving}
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
                        toggleMarketplace(marketplace)
                      }
                      className={`rounded-md p-2 hover:bg-gray-100 disabled:opacity-50 ${
                        marketplace.isActive

                          ? 'text-green-600'

                          : 'text-gray-400'
                      }`}
                    >
                      <Power size={17} />
                    </button>

                    <button
                      type="button"
                      title="Edit marketplace"
                      aria-label="Edit marketplace"
                      disabled={saving}
                      onClick={() =>
                        openEditForm(marketplace)
                      }
                      className="rounded-md p-2 text-gray-600 hover:bg-gray-100 disabled:opacity-50"
                    >
                      <Edit2 size={17} />
                    </button>

                    <button
                      type="button"
                      title="Delete marketplace"
                      aria-label="Delete marketplace"
                      disabled={saving}
                      onClick={() =>
                        deleteMarketplace(marketplace)
                      }
                      className="rounded-md p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 size={17} />
                    </button>

                  </div>

                ) : (

                  <div className="flex items-center gap-2 text-xs text-gray-500">
                    <Eye size={15} />
                    View only
                  </div>

                )}

              </div>

            )}

          </div>
        ))}

      </div>

    </div>
  );
}