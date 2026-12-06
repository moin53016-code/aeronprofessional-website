'use client';

import {
  useRef,
  useState,
  type FormEvent,
} from 'react';

import {
  useRouter,
} from 'next/navigation';

import {
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

export default function AdminLoginPage() {
  const router = useRouter();

  const submitting = useRef(false);

  const [email, setEmail] =
    useState('');

  const [password, setPassword] =
    useState('');

  const [error, setError] =
    useState('');

  const [loading, setLoading] =
    useState(false);

  const [
    showPassword,
    setShowPassword,
  ] = useState(false);

  const handleSubmit = async (
    event: FormEvent<HTMLFormElement>
  ) => {
    event.preventDefault();

    if (submitting.current) {
      return;
    }

    setError('');

    const normalizedEmail =
      email.trim().toLowerCase();

    if (!normalizedEmail || !password) {
      setError(
        'Please enter your email and password.'
      );

      return;
    }

    if (
      new TextEncoder()
        .encode(password)
        .length > 72
    ) {
      setError(
        'Invalid password length.'
      );

      return;
    }

    submitting.current = true;
    setLoading(true);

    const controller =
      new AbortController();

    const timeout = window.setTimeout(
      () => controller.abort(),
      30000
    );

    try {
      const response = await fetch(
        '/api/admin/auth/login',

        {
          method: 'POST',

          credentials: 'same-origin',

          cache: 'no-store',

          headers: {
            'Content-Type':
              'application/json',
          },

          body: JSON.stringify({
            email: normalizedEmail,
            password,
          }),

          signal: controller.signal,
        }
      );

      const data = await response
        .json()
        .catch(() => null);

      // TOO MANY LOGIN ATTEMPTS

      if (response.status === 429) {
        const retryAfter = Number(
          response.headers.get(
            'Retry-After'
          )
        );

        const minutes =
          Number.isFinite(retryAfter) &&
          retryAfter > 0

            ? Math.ceil(
                retryAfter / 60
              )

            : null;

        throw new Error(
          minutes

            ? `Too many login attempts. Try again in approximately ${minutes} minute(s).`

            : 'Too many login attempts. Please try again later.'
        );
      }

      // CSRF ERROR

      if (response.status === 403) {
        throw new Error(
          'Request could not be verified. Refresh the page and try again.'
        );
      }

      // AUTHENTICATION ERROR

      if (!response.ok || !data?.success) {
        throw new Error(
          data?.error ||
          'Unable to sign in.'
        );
      }

      // REMOVE PASSWORD FROM LOCAL STATE

      setPassword('');
      setShowPassword(false);

      // REDIRECT TO PROTECTED DASHBOARD

      router.replace('/admin');
      router.refresh();

    } catch (err: unknown) {
      if (
        err instanceof Error &&
        err.name === 'AbortError'
      ) {
        setError(
          'Login request timed out. Please try again.'
        );

      } else {
        setError(
          err instanceof Error

            ? err.message

            : 'Unable to sign in. Please try again.'
        );
      }

    } finally {
      window.clearTimeout(timeout);

      submitting.current = false;

      setLoading(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#f6f4ef] p-4">

      <div className="w-full max-w-md bg-white p-6 shadow-sm sm:p-8">

        {/* BRAND */}

        <div className="mb-8 text-center">

          <h1 className="text-xl font-bold tracking-[.2em]">
            AERON
          </h1>

          <p className="mt-1 text-[10px] tracking-[.3em] text-[#977447]">
            P R O F E S S I O N A L
          </p>

          <p className="mt-4 text-sm text-gray-500">
            Admin Dashboard
          </p>

        </div>

        {/* ERROR MESSAGE */}

        {error && (
          <div
            role="alert"
            aria-live="polite"
            className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        {/* LOGIN FORM */}

        <form
          onSubmit={handleSubmit}
          className="space-y-5"
        >

          {/* EMAIL */}

          <div>

            <label
              htmlFor="admin-email"
              className="mb-2 block text-xs font-bold tracking-wider"
            >
              EMAIL
            </label>

            <input
              id="admin-email"
              name="email"
              type="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              value={email}
              disabled={loading}
              onChange={(event) =>
                setEmail(
                  event.target.value
                )
              }
              required
              placeholder="Enter admin email"
              className="w-full border border-gray-300 p-3 text-sm focus:border-black focus:outline-none disabled:bg-gray-100"
            />

          </div>

          {/* PASSWORD */}

          <div>

            <label
              htmlFor="admin-password"
              className="mb-2 block text-xs font-bold tracking-wider"
            >
              PASSWORD
            </label>

            <div className="relative">

              <input
                id="admin-password"
                name="password"
                type={
                  showPassword
                    ? 'text'
                    : 'password'
                }
                autoComplete="current-password"
                value={password}
                maxLength={72}
                disabled={loading}
                onChange={(event) =>
                  setPassword(
                    event.target.value
                  )
                }
                required
                placeholder="Enter password"
                className="w-full border border-gray-300 p-3 pr-12 text-sm focus:border-black focus:outline-none disabled:bg-gray-100"
              />

              <button
                type="button"
                disabled={loading}
                aria-label={
                  showPassword
                    ? 'Hide password'
                    : 'Show password'
                }
                aria-pressed={showPassword}
                onClick={() =>
                  setShowPassword(
                    (previous) => !previous
                  )
                }
                className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-500 hover:text-black"
              >

                {showPassword
                  ? <EyeOff size={18} />
                  : <Eye size={18} />
                }

              </button>

            </div>

          </div>

          {/* SUBMIT */}

          <button
            type="submit"
            disabled={loading}
            className="flex w-full cursor-pointer items-center justify-center gap-2 bg-black py-3 text-xs font-bold tracking-wider text-white transition hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-50"
          >

            {loading ? (
              <>
                <Loader2
                  size={16}
                  className="animate-spin"
                />

                SIGNING IN...
              </>
            ) : (
              'SIGN IN'
            )}

          </button>

        </form>

        {/* SECURITY NOTICE */}

        <div className="mt-6 flex items-center justify-center gap-2 border-t border-gray-100 pt-5 text-xs text-gray-500">

          <ShieldCheck size={15} />

          Authorized personnel only

        </div>

      </div>

    </div>
  );
}