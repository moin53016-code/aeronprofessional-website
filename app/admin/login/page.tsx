'use client';

import {
  useRef,
  useState,
  type FormEvent,
} from 'react';

import {
  Eye,
  EyeOff,
  Loader2,
  ShieldCheck,
} from 'lucide-react';

const fieldClass =
  'w-full border border-gray-300 p-3 text-sm focus:border-black focus:outline-none disabled:bg-gray-100';

const labelClass =
  'mb-2 block text-xs font-bold tracking-wider';

export default function AdminLoginPage() {
  const submitting = useRef(false);

  const [email, setEmail] = useState('');

  const [password, setPassword] =
    useState('');

  const [newPassword, setNewPassword] =
    useState('');

  const [confirmPassword, setConfirmPassword] =
    useState('');

  const [mustChange, setMustChange] =
    useState(false);

  const [showPassword, setShowPassword] =
    useState(false);

  const [loading, setLoading] =
    useState(false);

  const [error, setError] = useState('');

  function resetPasswordChange() {
    setMustChange(false);
    setNewPassword('');
    setConfirmPassword('');
  }

  async function handleSubmit(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (submitting.current) return;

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
      new TextEncoder().encode(password).length > 72
    ) {
      setError('Invalid password length.');
      return;
    }

    if (mustChange) {
      if (
        newPassword.length < 15 ||
        new TextEncoder()
          .encode(newPassword).length > 72
      ) {
        setError(
          'New password must contain at least 15 characters and at most 72 UTF-8 bytes.'
        );

        return;
      }

      if (newPassword !== confirmPassword) {
        setError('New passwords do not match.');
        return;
      }

      if (newPassword === password) {
        setError(
          'Choose a different password from your temporary password.'
        );

        return;
      }
    }

    submitting.current = true;

    setLoading(true);

    const controller = new AbortController();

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
            'Content-Type': 'application/json',
          },

          body: JSON.stringify({
            email: normalizedEmail,

            password,

            ...(mustChange
              ? { newPassword }
              : {}),
          }),

          signal: controller.signal,
        }
      );

      const data = await response
        .json()
        .catch(() => null);

      if (
        data?.code ===
        'PASSWORD_CHANGE_REQUIRED'
      ) {
        setMustChange(true);
        setShowPassword(false);

        if (response.status !== 409) {
          setError(data.error);
        }

        return;
      }

      if (
        data?.code ===
        'NORMAL_LOGIN_REQUIRED'
      ) {
        resetPasswordChange();

        setError(
          'Please sign in normally using your current password.'
        );

        return;
      }

      if (response.status === 429) {
        const seconds = Number(
          response.headers.get('Retry-After')
        );

        throw new Error(
          seconds > 0
            ? `Too many login attempts. Try again in approximately ${Math.ceil(seconds / 60)} minute(s).`
            : 'Too many login attempts. Please try again later.'
        );
      }

      if (response.status === 403) {
        throw new Error(
          'Request could not be verified. Refresh and try again.'
        );
      }

      if (!response.ok || !data?.success) {
        if (response.status === 401) {
          resetPasswordChange();
        }

        throw new Error(
          data?.error || 'Unable to sign in.'
        );
      }

      // CLEAR CREDENTIALS FROM CLIENT STATE

      setPassword('');
      setShowPassword(false);
      resetPasswordChange();

      // CLEAR OLD CLIENT ROUTER STATE

      window.location.replace('/admin');

    } catch (err) {
      setError(
        err instanceof Error &&
        err.name === 'AbortError'

          ? 'Login request timed out. Please try again.'

          : err instanceof Error

            ? err.message

            : 'Unable to sign in.'
      );

    } finally {
      window.clearTimeout(timeout);

      submitting.current = false;

      setLoading(false);
    }
  }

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
            {mustChange
              ? 'Set Your New Password'
              : 'Admin Dashboard'}
          </p>
        </div>

        {/* PASSWORD CHANGE NOTICE */}

        {mustChange && (
          <div className="mb-5 border border-[#e5d8c5] bg-[#faf7f1] p-3 text-xs leading-6 text-[#806039]">
            Your account requires a new password
            before you can access the admin panel.
            Choose a password only you know.
          </div>
        )}

        {/* ERROR */}

        {error && (
          <div
            role="alert"
            className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-700"
          >
            {error}
          </div>
        )}

        <form
          onSubmit={handleSubmit}
          className="space-y-5"
        >

          {/* EMAIL */}

          <div>
            <label
              htmlFor="admin-email"
              className={labelClass}
            >
              EMAIL
            </label>

            <input
              id="admin-email"
              type="email"
              name="email"
              autoComplete="username"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              value={email}
              disabled={loading || mustChange}
              onChange={(event) =>
                setEmail(event.target.value)
              }
              required
              placeholder="Enter admin email"
              className={fieldClass}
            />
          </div>

          {/* PASSWORD */}

          <div>
            <label
              htmlFor="admin-password"
              className={labelClass}
            >
              {mustChange
                ? 'TEMPORARY PASSWORD'
                : 'PASSWORD'}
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
                disabled={loading || mustChange}
                onChange={(event) =>
                  setPassword(
                    event.target.value
                  )
                }
                required
                placeholder="Enter password"
                className={`${fieldClass} pr-12`}
              />

              {!mustChange && (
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
                      (old) => !old
                    )
                  }
                  className="absolute inset-y-0 right-0 flex items-center px-3 text-gray-500 hover:text-black"
                >
                  {showPassword
                    ? <EyeOff size={18} />
                    : <Eye size={18} />}
                </button>
              )}

            </div>
          </div>

          {/* FIRST LOGIN PASSWORD CHANGE */}

          {mustChange && (
            <>
              <div>
                <label
                  htmlFor="new-password"
                  className={labelClass}
                >
                  NEW PASSWORD
                </label>

                <input
                  id="new-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={15}
                  maxLength={72}
                  value={newPassword}
                  disabled={loading}
                  onChange={(event) =>
                    setNewPassword(
                      event.target.value
                    )
                  }
                  placeholder="Minimum 15 characters"
                  required
                  className={fieldClass}
                />
              </div>

              <div>
                <label
                  htmlFor="confirm-password"
                  className={labelClass}
                >
                  CONFIRM NEW PASSWORD
                </label>

                <input
                  id="confirm-password"
                  type="password"
                  autoComplete="new-password"
                  minLength={15}
                  maxLength={72}
                  value={confirmPassword}
                  disabled={loading}
                  onChange={(event) =>
                    setConfirmPassword(
                      event.target.value
                    )
                  }
                  placeholder="Re-enter new password"
                  required
                  className={fieldClass}
                />
              </div>
            </>
          )}

          {/* LOGIN BUTTON */}

          <button
            type="submit"
            disabled={loading}
            className="flex min-h-12 w-full items-center justify-center gap-2 bg-black py-3 text-xs font-bold tracking-wider text-white transition hover:bg-gray-800 disabled:opacity-50"
          >
            {loading && (
              <Loader2
                size={16}
                className="animate-spin"
              />
            )}

            {loading
              ? 'PLEASE WAIT...'
              : mustChange
                ? 'SET PASSWORD & SIGN IN'
                : 'SIGN IN'}
          </button>

          {mustChange && (
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                resetPasswordChange();
                setPassword('');
                setError('');
              }}
              className="w-full text-xs font-medium text-gray-500 hover:text-black"
            >
              Back to login
            </button>
          )}

        </form>

        <div className="mt-6 flex items-center justify-center gap-2 border-t border-gray-100 pt-5 text-xs text-gray-500">

          <ShieldCheck size={15} />

          Authorized personnel only

        </div>

      </div>
    </div>
  );
}