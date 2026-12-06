'use client';

import {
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
  X,
  Eye,
  EyeOff,
  ImageIcon,
  Loader2,
  ArrowRight,
} from 'lucide-react';

import ProductImageInput from
  '@/components/admin/ProductImageInput';

import {
  normalizeImageUrl,
} from '@/lib/image-url';

// ==========================================
// BANNER TYPES
// ==========================================

interface Banner {
  id: string;
  title: string;
  description: string;
  imageUrl: string;
  buttonLabel: string | null;
  displayOrder: number;
  isActive: boolean;
}

interface BannerForm {
  title: string;
  description: string;
  imageUrl: string;
  buttonLabel: string;
  displayOrder: number;
  isActive: boolean;
}

const DEFAULT_FORM: BannerForm = {
  title: '',
  description: '',
  imageUrl: '',
  buttonLabel: 'SHOP NOW',
  displayOrder: 0,
  isActive: true,
};

const fieldClass =
  'w-full min-w-0 rounded-md border border-gray-300 px-3 py-3 text-sm outline-none focus:border-black';

const labelClass =
  'mb-2 block text-xs font-bold tracking-wider text-gray-600';

// ==========================================
// BANNER IMAGE PREVIEW
// ==========================================

function BannerPreview({
  imageUrl,
  title,
}: {
  imageUrl: string;
  title: string;
}) {
  const [failed, setFailed] = useState(false);

  const source = normalizeImageUrl(imageUrl);

  if (!source || failed) {
    return (
      <div className="flex h-full w-full flex-col items-center justify-center gap-2 text-gray-400">
        <ImageIcon size={28} />

        <span className="text-xs">
          Image unavailable
        </span>
      </div>
    );
  }

  return (
    <img
      src={source}
      alt={title}
      loading="lazy"
      decoding="async"
      draggable={false}
      onError={() => setFailed(true)}
      className="block h-full w-full object-contain object-center"
    />
  );
}

// ==========================================
// MAIN BANNER MANAGEMENT COMPONENT
// ==========================================

export default function BannerList({
  initialBanners,
}: {
  initialBanners: Banner[];
}) {
  const router = useRouter();

  const requestLock = useRef(false);

  const [
    isRefreshing,
    startTransition,
  ] = useTransition();

  const [showForm, setShowForm] =
    useState(false);

  const [editingId, setEditingId] =
    useState<string | null>(null);

  const [form, setForm] =
    useState<BannerForm>({
      ...DEFAULT_FORM,
    });

  const [loading, setLoading] =
    useState(false);

  const [error, setError] =
    useState('');

  const busy = loading || isRefreshing;

  // UPDATE FORM FIELD

  function updateForm<
    K extends keyof BannerForm
  >(
    key: K,
    value: BannerForm[K]
  ) {
    setForm((previous) => ({
      ...previous,
      [key]: value,
    }));

    setError('');
  }

  // RESET FORM

  function closeForm() {
    setShowForm(false);
    setEditingId(null);
    setForm({ ...DEFAULT_FORM });
    setError('');
  }

  // OPEN NEW BANNER FORM

  function openAddForm() {
    setEditingId(null);
    setForm({ ...DEFAULT_FORM });
    setError('');
    setShowForm(true);
  }

  // OPEN EXISTING BANNER FORM

  function openEditForm(banner: Banner) {
    setEditingId(banner.id);

    setForm({
      title: banner.title,

      description: banner.description,

      imageUrl: banner.imageUrl,

      buttonLabel:
        banner.buttonLabel?.trim() ||
        'SHOP NOW',

      displayOrder: banner.displayOrder,

      isActive: banner.isActive,
    });

    setError('');
    setShowForm(true);

    window.scrollTo({
      top: 0,
      behavior: 'smooth',
    });
  }

  // SECURE ADMIN REQUEST

  async function request(
    endpoint: string,
    method: string,
    body?: object
  ) {
    const response = await fetch(
      endpoint,
      {
        method,

        credentials: 'same-origin',

        cache: 'no-store',

        ...(body
          ? {
              headers: {
                'Content-Type':
                  'application/json',
              },

              body: JSON.stringify(body),
            }
          : {}),
      }
    );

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

    if (!response.ok || !result?.success) {
      throw new Error(
        typeof result?.error === 'string'
          ? result.error
          : 'Unable to complete banner operation.'
      );
    }
  }

  // COMMON REQUEST MANAGEMENT

  async function runAction(
    action: () => Promise<void>
  ) {
    if (requestLock.current || busy) {
      return;
    }

    requestLock.current = true;

    setLoading(true);
    setError('');

    try {
      await action();

      startTransition(() => {
        router.refresh();
      });

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to complete banner operation.'
      );

    } finally {
      requestLock.current = false;

      setLoading(false);
    }
  }

  // ========================================
  // SAVE OR UPDATE BANNER
  // ========================================

  async function handleSave(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (busy || requestLock.current) {
      return;
    }

    const title = form.title.trim();

    const description =
      form.description.trim();

    if (!title || !description) {
      setError(
        'Please enter the banner title and description.'
      );

      return;
    }

    const imageUrl =
      normalizeImageUrl(form.imageUrl);

    if (!imageUrl) {
      setError(
        'Please upload an image or enter a valid HTTPS image URL.'
      );

      return;
    }

    if (
      !Number.isInteger(form.displayOrder) ||
      form.displayOrder < -2147483648 ||
      form.displayOrder > 2147483647
    ) {
      setError('Invalid display order.');
      return;
    }

    await runAction(async () => {
      const endpoint = editingId
        ? `/api/admin/banners/${editingId}`
        : '/api/admin/banners';

      await request(
        endpoint,

        editingId ? 'PUT' : 'POST',

        {
          title,

          description,

          imageUrl,

          buttonLabel:
            form.buttonLabel.trim() ||
            'SHOP NOW',

          displayOrder: form.displayOrder,

          isActive: form.isActive,
        }
      );

      closeForm();
    });
  }

  // ========================================
  // ACTIVATE / DEACTIVATE BANNER
  // ========================================

  async function handleToggleActive(
    banner: Banner
  ) {
    await runAction(async () => {
      await request(
        `/api/admin/banners/${banner.id}`,

        'PATCH',

        {
          isActive: !banner.isActive,
        }
      );

      if (editingId === banner.id) {
        closeForm();
      }
    });
  }

  // ========================================
  // DELETE BANNER
  // ========================================

  async function handleDelete(id: string) {
    if (busy || requestLock.current) {
      return;
    }

    if (
      !window.confirm(
        'Are you sure you want to delete this banner?'
      )
    ) {
      return;
    }

    await runAction(async () => {
      await request(
        `/api/admin/banners/${id}`,
        'DELETE'
      );

      if (editingId === id) {
        closeForm();
      }
    });
  }

  return (
    <div className="w-full min-w-0">

      {/* ADD BANNER BUTTON */}

      <div className="mb-5 flex justify-end">
        <button
          type="button"
          disabled={busy}
          onClick={
            showForm
              ? closeForm
              : openAddForm
          }
          className="flex items-center gap-2 bg-black px-5 py-3 text-xs font-bold tracking-wider text-white transition hover:bg-gray-800 disabled:opacity-50"
        >
          {showForm ? (
            <X size={16} />
          ) : (
            <Plus size={16} />
          )}

          {showForm
            ? 'CANCEL'
            : 'ADD BANNER'}
        </button>
      </div>

      {/* ERROR MESSAGE */}

      {error && (
        <div
          role="alert"
          className="mb-5 rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {/* ADD / EDIT BANNER FORM */}

      {showForm && (
        <form
          onSubmit={handleSave}
          className="mb-6 rounded-lg border border-gray-200 bg-white p-4 sm:p-6"
        >
          <div className="mb-6 flex items-center justify-between">
            <h3 className="text-lg font-semibold text-gray-900">
              {editingId
                ? 'Edit Homepage Banner'
                : 'Add Homepage Banner'}
            </h3>

            <button
              type="button"
              disabled={busy}
              onClick={closeForm}
              aria-label="Close banner form"
              className="text-gray-400 hover:text-black"
            >
              <X size={20} />
            </button>
          </div>

          <fieldset disabled={busy}>

            <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

              {/* BANNER TITLE */}

              <div className="md:col-span-2">
                <label
                  htmlFor="banner-title"
                  className={labelClass}
                >
                  TITLE *
                </label>

                <textarea
                  id="banner-title"
                  value={form.title}
                  onChange={(event) =>
                    updateForm(
                      'title',
                      event.target.value
                    )
                  }
                  maxLength={500}
                  rows={4}
                  required
                  className={fieldClass}
                  placeholder={
                    'PROFESSIONAL\nSTYLING.\nPERFECT\nRESULTS.'
                  }
                />

                <p className="mt-2 text-xs leading-relaxed text-gray-500">
                  Press Enter to control line breaks.
                  Complete words stay together and
                  automatically resize to fit the banner.
                  Short titles of up to four words display
                  one word per line.
                </p>
              </div>

              {/* BANNER DESCRIPTION */}

              <div className="md:col-span-2">
                <label
                  htmlFor="banner-description"
                  className={labelClass}
                >
                  DESCRIPTION *
                </label>

                <textarea
                  id="banner-description"
                  value={form.description}
                  onChange={(event) =>
                    updateForm(
                      'description',
                      event.target.value
                    )
                  }
                  maxLength={5000}
                  rows={4}
                  required
                  className={fieldClass}
                  placeholder="Enter promotional banner description..."
                />
              </div>

              {/* BANNER IMAGE */}

              <div className="md:col-span-2">
                <div className="rounded-lg border border-gray-200 p-4 sm:p-6">

                  <h4 className="mb-3 flex items-center gap-2 text-sm font-bold tracking-wider">
                    <ImageIcon size={18} />

                    BANNER IMAGE *
                  </h4>

                  {/* RECOMMENDED IMAGE SIZE */}

                  <div className="mb-5 rounded-md border border-gray-200 bg-gray-50 p-3">
                    <p className="text-xs font-semibold text-gray-800">
                      Recommended: 1500 × 1000 px (3:2)
                    </p>

                    <p className="mt-1 text-xs leading-relaxed text-gray-500">
                      Width: 1500 px — Height: 1000 px.
                      Use a high-quality landscape image.
                      The full image will remain visible on
                      desktop, tablet and mobile without
                      stretching or cropping.
                    </p>
                  </div>

                  <ProductImageInput
                    key={editingId ?? 'new-banner'}
                    value={form.imageUrl}
                    onChange={(url) =>
                      updateForm('imageUrl', url)
                    }
                  />

                </div>
              </div>

              {/* EDITABLE BUTTON LABEL */}

              <div className="md:col-span-2">
                <label
                  htmlFor="banner-button-label"
                  className={labelClass}
                >
                  BUTTON LABEL
                </label>

                <input
                  id="banner-button-label"
                  value={form.buttonLabel}
                  onChange={(event) =>
                    updateForm(
                      'buttonLabel',
                      event.target.value
                    )
                  }
                  maxLength={100}
                  className={fieldClass}
                  placeholder="SHOP NOW"
                />

                <p className="mt-2 text-xs leading-relaxed text-gray-500">
                  Only the button text can be changed.
                  The button always opens Shop All.
                </p>

                {/* BUTTON PREVIEW */}

                <div className="mt-4">
                  <p className="mb-2 text-xs text-gray-500">
                    Button Preview
                  </p>

                  <span className="inline-flex max-w-full items-center gap-3 bg-[#c6a77a] px-6 py-4 text-xs font-bold tracking-wider text-black">
                    <span className="min-w-0 break-words">
                      {form.buttonLabel.trim() ||
                        'SHOP NOW'}
                    </span>

                    <ArrowRight
                      size={16}
                      className="shrink-0"
                    />
                  </span>
                </div>
              </div>

              {/* DISPLAY ORDER */}

              <div>
                <label
                  htmlFor="banner-display-order"
                  className={labelClass}
                >
                  DISPLAY ORDER
                </label>

                <input
                  id="banner-display-order"
                  type="number"
                  value={form.displayOrder}
                  min={-2147483648}
                  max={2147483647}
                  step={1}
                  onChange={(event) =>
                    updateForm(
                      'displayOrder',
                      Number(event.target.value)
                    )
                  }
                  className={fieldClass}
                />

                <p className="mt-2 text-xs text-gray-500">
                  Lower numbers appear first.
                </p>
              </div>

              {/* ACTIVE STATUS */}

              <div className="flex items-center md:pt-6">
                <label className="flex cursor-pointer items-center gap-3">
                  <input
                    type="checkbox"
                    checked={form.isActive}
                    onChange={(event) =>
                      updateForm(
                        'isActive',
                        event.target.checked
                      )
                    }
                    className="h-4 w-4 accent-black"
                  />

                  <span className="text-sm font-medium">
                    Active (Visible on Homepage)
                  </span>
                </label>
              </div>

            </div>

            {/* AUTOMATIC ROTATION INFORMATION */}

            <p className="mt-5 text-xs leading-relaxed text-gray-500">
              When multiple banners are live, they
              automatically rotate every 20 seconds
              in display order.
            </p>

            {/* FORM ACTIONS */}

            <div className="mt-6 flex flex-wrap gap-3 border-t border-gray-100 pt-5">
              <button
                type="submit"
                disabled={busy}
                className="flex items-center justify-center gap-2 bg-black px-6 py-3 text-xs font-bold tracking-wider text-white transition hover:bg-gray-800 disabled:opacity-50"
              >
                {busy && (
                  <Loader2
                    size={15}
                    className="animate-spin"
                  />
                )}

                {loading
                  ? 'SAVING...'
                  : isRefreshing
                    ? 'REFRESHING...'
                    : editingId
                      ? 'UPDATE BANNER'
                      : 'SAVE BANNER'}
              </button>

              <button
                type="button"
                disabled={busy}
                onClick={closeForm}
                className="border border-gray-300 px-6 py-3 text-xs font-bold tracking-wider hover:bg-gray-50"
              >
                CANCEL
              </button>
            </div>

          </fieldset>
        </form>
      )}

      {/* EXISTING BANNER LIST */}

      <div className="grid grid-cols-1 gap-5 md:grid-cols-2">

        {initialBanners.length === 0 && (
          <div className="rounded-lg border border-gray-200 bg-white p-10 text-center text-sm text-gray-400 md:col-span-2">
            No banners found. Add a banner above.
          </div>
        )}

        {initialBanners.map((banner) => (
          <div
            key={banner.id}
            className="flex min-w-0 flex-col overflow-hidden rounded-lg border border-gray-200 bg-white"
          >
            {/* BANNER IMAGE PREVIEW */}

            <div className="relative flex aspect-[16/10] w-full items-center justify-center overflow-hidden bg-[#f6f5f2] p-3">
              <BannerPreview
                key={banner.imageUrl}
                imageUrl={banner.imageUrl}
                title={banner.title}
              />

              <div className="absolute right-3 top-3 flex flex-wrap gap-2">
                <span
                  className={`rounded px-2 py-1 text-[10px] font-bold uppercase ${
                    banner.isActive
                      ? 'bg-green-100 text-green-700'
                      : 'bg-gray-700 text-white'
                  }`}
                >
                  {banner.isActive
                    ? 'Active'
                    : 'Inactive'}
                </span>

                <span className="rounded bg-black/80 px-2 py-1 text-[10px] font-bold text-white">
                  Order: {banner.displayOrder}
                </span>
              </div>
            </div>

            {/* BANNER INFORMATION */}

            <div className="flex flex-1 flex-col p-5">
              <h4 className="whitespace-pre-line break-words text-lg font-bold text-gray-900">
                {banner.title}
              </h4>

              <p className="mt-2 line-clamp-3 break-words text-sm leading-relaxed text-gray-500">
                {banner.description}
              </p>

              <p className="mt-3 break-words text-xs text-gray-500">
                Button:{' '}

                <span className="font-semibold text-gray-800">
                  {banner.buttonLabel?.trim() ||
                    'SHOP NOW'}
                </span>
              </p>

              {/* BANNER ACTIONS */}

              <div className="mt-auto pt-5">
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-gray-100 pt-4">

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      handleToggleActive(banner)
                    }
                    className="flex items-center gap-2 text-xs font-medium text-gray-600 hover:text-black disabled:opacity-50"
                  >
                    {banner.isActive ? (
                      <EyeOff size={15} />
                    ) : (
                      <Eye size={15} />
                    )}

                    {banner.isActive
                      ? 'Deactivate'
                      : 'Activate'}
                  </button>

                  <div className="flex items-center gap-3">

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        openEditForm(banner)
                      }
                      title="Edit banner"
                      aria-label="Edit banner"
                      className="rounded border border-gray-200 p-2 text-gray-600 hover:border-black hover:text-black disabled:opacity-50"
                    >
                      <Edit2 size={16} />
                    </button>

                    <button
                      type="button"
                      disabled={busy}
                      onClick={() =>
                        handleDelete(banner.id)
                      }
                      title="Delete banner"
                      aria-label="Delete banner"
                      className="rounded border border-red-100 p-2 text-red-500 hover:bg-red-50 disabled:opacity-50"
                    >
                      <Trash2 size={16} />
                    </button>

                  </div>
                </div>
              </div>
            </div>
          </div>
        ))}

      </div>
    </div>
  );
}