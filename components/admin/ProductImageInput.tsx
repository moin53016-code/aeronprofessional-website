'use client';

import {
  useId,
  useRef,
  useState,
  type ChangeEvent,
} from 'react';

import {
  Upload,
  Link2,
  ImageIcon,
  Loader2,
  X,
  CheckCircle2,
} from 'lucide-react';

import {
  normalizeImageUrl,
} from '@/lib/image-url';

import {
  MAX_IMAGE_SIZE,
  ALLOWED_IMAGE_TYPES,
  isAllowedImageType,
} from '@/lib/media-config';

// COMPONENT PROPS

interface ProductImageInputProps {
  value: string;

  onChange: (url: string) => void;
}

// FORMAT IMAGE SIZE

function formatSize(
  bytes: number
): string {

  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {

    return `${(
      bytes / 1024
    ).toFixed(1)} KB`;
  }

  return `${(
    bytes / (1024 * 1024)
  ).toFixed(2)} MB`;
}

// IMAGE INPUT COMPONENT

export default function ProductImageInput({
  value,
  onChange,
}: ProductImageInputProps) {

  const inputId =
    useId();

  const uploadLock =
    useRef(false);

  const [mode, setMode] =
    useState<'upload' | 'url'>(
      'url'
    );

  const [uploading, setUploading] =
    useState(false);

  const [error, setError] =
    useState('');

  const [success, setSuccess] =
    useState('');

  const [failedUrl, setFailedUrl] =
    useState('');

  // VALIDATE PREVIEW URL

  const previewUrl =
    normalizeImageUrl(value);

  const previewFailed =
    Boolean(value) &&
    (
      !previewUrl ||
      failedUrl === previewUrl
    );

  // HANDLE IMAGE URL CHANGE

  const handleUrlChange = (
    input: string
  ) => {

    setError('');

    setSuccess('');

    setFailedUrl('');

    onChange(input);
  };

  // NORMALIZE EXTERNAL IMAGE URL

  const applyImageUrl = () => {

    if (!value.trim()) {

      onChange('');

      return;
    }

    const normalized =
      normalizeImageUrl(value);

    if (!normalized) {

      setError(
        'Please enter a valid HTTPS image URL.'
      );

      return;
    }

    setError('');

    setFailedUrl('');

    onChange(normalized);
  };

  // HANDLE FILE UPLOAD

  const handleFileUpload = async (
    event: ChangeEvent<HTMLInputElement>
  ) => {

    const input =
      event.currentTarget;

    const file =
      input.files?.[0];

    if (
      !file ||
      uploadLock.current
    ) {

      return;
    }

    setError('');

    setSuccess('');

    // VALIDATE FILE TYPE

    if (
      !isAllowedImageType(file.type)
    ) {

      setError(
        'Only JPG, PNG, WebP and static GIF images are allowed.'
      );

      input.value = '';

      return;
    }

    // REJECT EMPTY FILES

    if (file.size <= 0) {

      setError(
        'Image file cannot be empty.'
      );

      input.value = '';

      return;
    }

    // VALIDATE FILE SIZE

    if (
      file.size >
      MAX_IMAGE_SIZE
    ) {

      setError(
        'Maximum image size is 4 MB. Please compress the image before uploading.'
      );

      input.value = '';

      return;
    }

    // PREVENT DUPLICATE UPLOADS

    uploadLock.current = true;

    setUploading(true);

    const controller =
      new AbortController();

    const timeout =
      window.setTimeout(
        () => controller.abort(),

        60000
      );

    try {

      const formData =
        new FormData();

      formData.append(
        'file',

        file
      );

      // UPLOAD TO SECURE ADMIN API

      const response =
        await fetch(
          '/api/admin/upload',

          {
            method: 'POST',

            credentials:
              'same-origin',

            cache: 'no-store',

            body: formData,

            signal:
              controller.signal,
          }
        );

      const data =
        await response.json()
          .catch(() => null);

      // SESSION EXPIRED

      if (
        response.status === 401
      ) {

        throw new Error(
          'Your session has expired. Please log in again.'
        );
      }

      // ACCESS DENIED

      if (
        response.status === 403
      ) {

        throw new Error(
          'You do not have permission to upload this image, or the request origin could not be verified.'
        );
      }

      // REQUEST TOO LARGE

      if (
        response.status === 413
      ) {

        throw new Error(
          'Image is too large. Maximum upload size is 4 MB.'
        );
      }

      // VERIFY RESPONSE

      if (
        !response.ok ||
        !data?.success ||
        typeof data.url !== 'string'
      ) {

        throw new Error(
          typeof data?.error === 'string'

            ? data.error

            : 'Image upload failed.'
        );
      }

      // VERIFY RETURNED IMAGE URL

      const imageUrl =
        normalizeImageUrl(
          data.url
        );

      if (
        !imageUrl ||
        !imageUrl.startsWith(
          'https://'
        )
      ) {

        throw new Error(
          'Invalid uploaded image URL.'
        );
      }

      // UPDATE PARENT FORM

      setFailedUrl('');

      onChange(imageUrl);

      // SHOW OPTIMIZATION RESULT

      const sizeMessage =
        typeof data.size === 'number'

          ? ` Optimized size: ${formatSize(
              data.size
            )}.`

          : '';

      setSuccess(
        `Image uploaded successfully.${sizeMessage}`
      );

    } catch (err: unknown) {

      if (
        err instanceof Error &&
        err.name === 'AbortError'
      ) {

        setError(
          'Upload timed out. Please check the image before retrying.'
        );

      } else {

        setError(
          err instanceof Error

            ? err.message

            : 'Image upload failed.'
        );
      }

    } finally {

      window.clearTimeout(
        timeout
      );

      uploadLock.current = false;

      setUploading(false);

      input.value = '';
    }
  };

  // REMOVE IMAGE FROM FORM

  const removeImage = () => {

    onChange('');

    setError('');

    setSuccess('');

    setFailedUrl('');
  };

  return (

    <div className="w-full min-w-0 space-y-5">

      {/* IMAGE SOURCE OPTIONS */}

      <div className="grid grid-cols-2 gap-2">

        <button
          type="button"
          disabled={uploading}
          onClick={() => {
            setMode('upload');
            setError('');
          }}
          className={`flex min-w-0 items-center justify-center gap-2 rounded-md border px-2 py-3 text-xs font-semibold transition sm:text-sm ${
            mode === 'upload'

              ? 'border-black bg-black text-white'

              : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
          }`}
        >

          <Upload size={16} />

          Upload Image

        </button>

        <button
          type="button"
          disabled={uploading}
          onClick={() => {
            setMode('url');
            setError('');
          }}
          className={`flex min-w-0 items-center justify-center gap-2 rounded-md border px-2 py-3 text-xs font-semibold transition sm:text-sm ${
            mode === 'url'

              ? 'border-black bg-black text-white'

              : 'border-gray-300 bg-white text-gray-700 hover:bg-gray-50'
          }`}
        >

          <Link2 size={16} />

          Image URL

        </button>

      </div>

      {/* FILE UPLOAD */}

      {mode === 'upload' ? (

        <div className="rounded-lg border-2 border-dashed border-gray-300 p-5 text-center sm:p-8">

          {uploading ? (

            <div
              role="status"
              className="flex flex-col items-center gap-3"
            >

              <Loader2
                size={28}
                className="animate-spin text-gray-600"
              />

              <p className="text-sm font-medium text-gray-700">

                Processing and uploading image...

              </p>

              <p className="text-xs text-gray-500">

                Optimizing image for the website.

              </p>

            </div>

          ) : (

            <label className="flex cursor-pointer flex-col items-center gap-3">

              <Upload
                size={30}
                className="text-gray-500"
              />

              <span className="text-sm font-semibold">

                Choose Image From Computer

              </span>

              <span className="text-xs text-gray-500">

                JPG, PNG, WebP, static GIF — Max 4 MB

              </span>

              <span className="text-xs text-gray-400">

                Images are automatically optimized.

              </span>

              <input
                type="file"
                accept={
                  ALLOWED_IMAGE_TYPES.join(',')
                }
                onChange={handleFileUpload}
                className="sr-only"
                disabled={uploading}
              />

            </label>

          )}

        </div>

      ) : (

        <div className="space-y-3">

          <label
            htmlFor={inputId}
            className="block text-xs font-bold tracking-wider text-gray-600"
          >

            IMAGE URL

          </label>

          <input
            id={inputId}
            type="text"
            inputMode="url"
            autoComplete="off"
            spellCheck={false}
            maxLength={2048}
            value={value}
            disabled={uploading}
            onChange={(event) =>
              handleUrlChange(
                event.target.value
              )
            }
            onBlur={applyImageUrl}
            onPaste={(event) => {

              const pasted =
                event.clipboardData.getData(
                  'text'
                );

              const normalized =
                normalizeImageUrl(pasted);

              if (normalized) {

                event.preventDefault();

                handleUrlChange(
                  normalized
                );
              }
            }}
            placeholder="Paste a public HTTPS image URL"
            className="w-full min-w-0 rounded-md border border-gray-300 px-3 py-3 text-sm outline-none focus:border-black"
          />

          <button
            type="button"
            disabled={uploading}
            onClick={applyImageUrl}
            className="w-full rounded-md bg-black px-4 py-3 text-xs font-bold tracking-wider text-white hover:bg-gray-800"
          >

            LOAD IMAGE

          </button>

          <p className="text-xs leading-relaxed text-gray-500">

            Supports public HTTPS image URLs,
            Google Drive, Cloudinary, ImageKit
            and Dropbox links.

          </p>

        </div>

      )}

      {/* ERROR MESSAGE */}

      {error && (

        <div
          role="alert"
          className="rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700"
        >

          {error}

        </div>

      )}

      {/* SUCCESS MESSAGE */}

      {success && (

        <div
          role="status"
          className="flex items-start gap-2 rounded-md border border-green-200 bg-green-50 p-3 text-sm text-green-700"
        >

          <CheckCircle2
            size={17}
            className="mt-0.5 shrink-0"
          />

          <span>{success}</span>

        </div>

      )}

      {/* IMAGE PREVIEW */}

      <div className="overflow-hidden rounded-lg border border-gray-200 bg-white">

        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-gray-200 bg-gray-50 px-4 py-3">

          <span className="flex items-center gap-2 text-xs font-bold tracking-wider">

            <ImageIcon size={16} />

            IMAGE PREVIEW

          </span>

          {value && (

            <button
              type="button"
              onClick={removeImage}
              disabled={uploading}
              className="flex items-center gap-1 text-xs font-semibold text-red-600 hover:text-red-800 disabled:opacity-50"
            >

              <X size={14} />

              Remove Image

            </button>

          )}

        </div>

        <div className="relative mx-auto flex aspect-square w-full max-w-lg items-center justify-center overflow-hidden bg-white p-3 sm:p-5 md:p-6">

          {previewUrl && !previewFailed ? (

            <img
              key={previewUrl}
              src={previewUrl}
              alt="Image preview"
              draggable={false}
              referrerPolicy="no-referrer"
              decoding="async"
              onError={() =>
                setFailedUrl(
                  previewUrl
                )
              }
              className="block h-full w-full max-h-full max-w-full object-contain object-center"
            />

          ) : (

            <div className="flex flex-col items-center justify-center gap-3 text-center text-gray-400">

              <ImageIcon size={32} />

              <span className="text-xs">

                {previewFailed

                  ? 'Unable to load image preview'

                  : 'Your image will appear here'}

              </span>

              {previewFailed && (

                <p className="max-w-xs text-xs text-red-500">

                  Check the image URL and public
                  sharing permissions.

                </p>

              )}

            </div>

          )}

        </div>

        {previewUrl && (

          <p className="break-all border-t border-gray-100 px-4 py-3 text-xs text-gray-500">

            {previewUrl}

          </p>

        )}

      </div>

      <p className="text-center text-xs text-gray-500">

        Images automatically fit the available space
        without cropping or stretching.

      </p>

    </div>
  );
}