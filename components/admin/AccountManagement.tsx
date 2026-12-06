          'use client';

import {
  useState,
  useRef,
  useTransition,
  type FormEvent,
  type ReactNode,
} from 'react';

import { useRouter } from 'next/navigation';

import {
  Users,
  User,
  Plus,
  Pencil,
  Trash2,
  LockKeyhole,
  ShieldCheck,
  Loader2,
  X,
} from 'lucide-react';

interface Account {
  id: string;
  name: string;
  email: string;
  role: string;
  isActive: boolean;
  mustChangePassword: boolean;
}

interface Viewer {
  id: string;
  name: string;
  email: string;
  role: string;
}

interface Props {
  viewer: Viewer;
  initialAccounts: Account[];
}

type EditorState =
  | { mode: 'create' }
  | { mode: 'edit'; account: Account }
  | { mode: 'remove'; account: Account };

const cardClass =
  'min-w-0 rounded-lg border border-gray-200 bg-white p-4 sm:p-6';

const fieldClass =
  'w-full min-w-0 rounded border border-gray-300 bg-white px-3 py-3 text-sm outline-none focus:border-black disabled:bg-gray-100';

const primaryClass =
  'inline-flex min-h-11 items-center justify-center gap-2 bg-black px-5 py-3 text-xs font-bold tracking-wider text-white transition hover:bg-gray-800 disabled:opacity-50';

const secondaryClass =
  'inline-flex min-h-10 items-center justify-center gap-2 rounded border border-gray-200 px-3 py-2 text-xs font-medium text-gray-700 transition hover:bg-gray-100 disabled:opacity-50';

// ==========================================
// SHARED FORM FIELD
// ==========================================

function Field({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  return (
    <label className="block min-w-0">
      <span className="mb-2 block text-xs font-bold tracking-wider text-gray-600">
        {label}
      </span>

      {children}
    </label>
  );
}

// ==========================================
// PASSWORD INPUT
// ==========================================

function PasswordField({
  label,
  name,
  required = true,
  temporary = false,
}: {
  label: string;
  name: string;
  required?: boolean;
  temporary?: boolean;
}) {
  return (
    <Field label={label}>
      <input
        name={name}
        type="password"
        required={required}
        minLength={temporary ? 15 : undefined}
        maxLength={72}
        autoComplete={
          temporary
            ? 'new-password'
            : 'current-password'
        }
        placeholder={
          temporary
            ? 'Minimum 15 characters'
            : 'Verify your current password'
        }
        className={fieldClass}
      />
    </Field>
  );
}

// ==========================================
// MAIN ACCOUNT MANAGEMENT
// ==========================================

export default function AccountManagement({
  viewer,
  initialAccounts,
}: Props) {
  const router = useRouter();

  const isOwner =
    viewer.role === 'OWNER';

  const [tab, setTab] = useState<
    'accounts' | 'profile'
  >(isOwner ? 'accounts' : 'profile');

  const [editor, setEditor] =
    useState<EditorState | null>(null);

  const [error, setError] =
    useState('');

  const [message, setMessage] =
    useState('');

  const [loading, setLoading] =
    useState(false);

  const [refreshing, startTransition] =
    useTransition();

  const lock = useRef(false);

  const busy = loading || refreshing;

  const accounts = isOwner
    ? initialAccounts
    : [];

  const admins = accounts.filter(
    (item) => item.role === 'ADMIN'
  ).length;

  const editors = accounts.filter(
    (item) => item.role === 'EDITOR'
  ).length;

  function openEditor(
    value: EditorState
  ) {
    setError('');
    setMessage('');
    setEditor(value);
  }

  function changeTab(
    value: 'accounts' | 'profile'
  ) {
    setTab(value);
    setEditor(null);
    setError('');
    setMessage('');
  }

  // ========================================
  // SECURE ACCOUNT ACTION
  // ========================================

  async function sendAction(
    payload: object
  ): Promise<boolean> {
    if (lock.current || busy) {
      return false;
    }

    lock.current = true;

    setLoading(true);
    setError('');
    setMessage('');

    try {
      const response = await fetch(
        '/api/admin/accounts',
        {
          method: 'POST',

          credentials: 'same-origin',

          cache: 'no-store',

          headers: {
            'Content-Type':
              'application/json',
          },

          body: JSON.stringify(payload),
        }
      );

      const data = await response
        .json()
        .catch(() => null);

      if (response.status === 401) {
        window.location.replace(
          '/admin/login'
        );

        return false;
      }

      if (
        !response.ok ||
        !data?.success
      ) {
        throw new Error(
          typeof data?.error === 'string'
            ? data.error
            : 'Account operation failed.'
        );
      }

      if (data.loginRequired) {
        window.location.replace(
          '/admin/login'
        );

        return true;
      }

      setMessage(
        data.message ||
        'Changes saved successfully.'
      );

      startTransition(() => {
        router.refresh();
      });

      return true;

    } catch (err) {
      setError(
        err instanceof Error
          ? err.message
          : 'Unable to save account changes.'
      );

      return false;

    } finally {
      lock.current = false;
      setLoading(false);
    }
  }

  // ========================================
  // CREATE / EDIT / REMOVE EMPLOYEE
  // ========================================

  async function submitEmployee(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (!editor || busy || !isOwner) return;

    const form = event.currentTarget;

    const data = new FormData(form);

    const currentPassword = String(
      data.get('currentPassword') ?? ''
    );

    if (editor.mode === 'remove') {

      if (
        data.get('confirmRemoval') !== 'on'
      ) {
        setError(
          'Please confirm account removal.'
        );

        return;
      }

      const success = await sendAction({
        action: 'remove',

        id: editor.account.id,

        currentPassword,
      });

      if (success) {
        form.reset();
        setEditor(null);
      }

      return;
    }

    const name = String(
      data.get('name') ?? ''
    ).trim();

    const email = String(
      data.get('email') ?? ''
    ).trim().toLowerCase();

    const role = String(
      data.get('role') ?? ''
    );

    const password = String(
      data.get('password') ?? ''
    );

    if (
      role !== 'ADMIN' &&
      role !== 'EDITOR'
    ) {
      setError('Select a valid account role.');
      return;
    }

    if (
      password &&
      (
        password.length < 15 ||
        new TextEncoder()
          .encode(password).length > 72
      )
    ) {
      setError(
        'Password must contain at least 15 characters and at most 72 UTF-8 bytes.'
      );

      return;
    }

    const payload =
      editor.mode === 'create'
        ? {
            action: 'create',
            name,
            email,
            role,
            password,
            currentPassword,
          }
        : {
            action: 'update',

            id: editor.account.id,

            name,
            email,
            role,

            isActive:
              data.get('isActive') === 'on',

            currentPassword,

            ...(password
              ? { password }
              : {}),
          };

    const success =
      await sendAction(payload);

    if (success) {
      form.reset();
      setEditor(null);
    }
  }

  // ========================================
  // CHANGE OWNER EMAIL / NAME
  // ========================================

  async function submitProfile(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (busy || !isOwner) return;

    const form = event.currentTarget;

    const data = new FormData(form);

    const success = await sendAction({
      action: 'profile',

      name: String(
        data.get('name') ?? ''
      ).trim(),

      email: String(
        data.get('email') ?? ''
      ).trim().toLowerCase(),

      currentPassword: String(
        data.get('currentPassword') ?? ''
      ),
    });

    if (success) {
      form.reset();
    }
  }

  // ========================================
  // CHANGE OWN PASSWORD
  // ========================================

  async function submitPassword(
    event: FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    if (busy) return;

    const form = event.currentTarget;

    const data = new FormData(form);

    const password = String(
      data.get('password') ?? ''
    );

    const confirmPassword = String(
      data.get('confirmPassword') ?? ''
    );

    if (password !== confirmPassword) {
      setError(
        'New passwords do not match.'
      );

      return;
    }

    if (
      password.length < 15 ||
      new TextEncoder()
        .encode(password).length > 72
    ) {
      setError(
        'Password must contain at least 15 characters and at most 72 UTF-8 bytes.'
      );

      return;
    }

    const success = await sendAction({
      action: 'password',

      currentPassword: String(
        data.get('currentPassword') ?? ''
      ),

      password,
    });

    if (success) {
      form.reset();
    }
  }

  const editingAccount =
    editor?.mode === 'edit'
      ? editor.account
      : null;

  return (
    <div className="mx-auto w-full max-w-6xl space-y-6">

      {/* PAGE HEADER */}

      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          {isOwner
            ? 'Account Management'
            : 'My Account'}
        </h1>

        <p className="mt-2 text-sm text-gray-500">
          {isOwner
            ? 'Manage administrator access and account security.'
            : 'Manage your personal account security.'}
        </p>
      </div>

      {/* OWNER TABS */}

      {isOwner && (
        <div className="flex flex-wrap gap-2 border-b border-gray-200">

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              changeTab('accounts')
            }
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium ${
              tab === 'accounts'
                ? 'border-[#977447] text-[#977447]'
                : 'border-transparent text-gray-500'
            }`}
          >
            <Users size={17} />

            Manage Accounts
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() =>
              changeTab('profile')
            }
            className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-medium ${
              tab === 'profile'
                ? 'border-[#977447] text-[#977447]'
                : 'border-transparent text-gray-500'
            }`}
          >
            <User size={17} />

            My Account
          </button>

        </div>
      )}

      {/* MESSAGES */}

      {error && (
        <div
          role="alert"
          className="rounded border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          {error}
        </div>
      )}

      {message && (
        <div
          role="status"
          className="rounded border border-green-200 bg-green-50 p-4 text-sm text-green-700"
        >
          {message}
        </div>
      )}

      {/* ==================================
          MANAGE ACCOUNTS
      ================================== */}

      {isOwner && tab === 'accounts' ? (

        <>
          {/* ACCOUNT STATISTICS */}

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">

            {[
              {
                label: 'Total Accounts',
                value: accounts.length,
              },
              {
                label: 'Administrators',
                value: admins,
              },
              {
                label: 'Editors',
                value: editors,
              },
            ].map((item) => (
              <div
                key={item.label}
                className={cardClass}
              >
                <p className="text-xs text-gray-500">
                  {item.label}
                </p>

                <p className="mt-2 text-3xl font-bold text-gray-900">
                  {item.value}
                </p>
              </div>
            ))}

          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">

            <h2 className="font-semibold">
              All Accounts
            </h2>

            <button
              type="button"
              disabled={busy}
              onClick={() =>
                openEditor({
                  mode: 'create',
                })
              }
              className={primaryClass}
            >
              <Plus size={16} />

              ADD ACCOUNT
            </button>

          </div>

          {/* ACCOUNT FORM */}

          {editor && (
            <form
              key={
                editor.mode === 'create'
                  ? 'create'
                  : `${editor.mode}-${editor.account.id}`
              }
              onSubmit={submitEmployee}
              className={cardClass}
            >

              <div className="mb-5 flex items-center justify-between">

                <h3 className="font-semibold">
                  {editor.mode === 'create'
                    ? 'Create New Account'
                    : editor.mode === 'edit'
                      ? 'Edit Account'
                      : 'Remove Account'}
                </h3>

                <button
                  type="button"
                  disabled={busy}
                  aria-label="Close form"
                  onClick={() =>
                    setEditor(null)
                  }
                >
                  <X size={20} />
                </button>

              </div>

              <fieldset
                disabled={busy}
                className="space-y-4"
              >

                {editor.mode === 'remove' ? (

                  <>
                    <div className="rounded border border-red-200 bg-red-50 p-4 text-sm leading-6 text-red-700">
                      Permanently remove{' '}
                      <strong>
                        {editor.account.name}
                      </strong>
                      ? Their active sessions will
                      be revoked. Existing products
                      and website content will remain.
                    </div>

                    <label className="flex items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        name="confirmRemoval"
                        required
                        className="h-4 w-4"
                      />

                      I confirm permanent account removal.
                    </label>
                  </>

                ) : (

                  <>
                    <div className="grid gap-4 sm:grid-cols-2">

                      <Field label="FULL NAME">
                        <input
                          name="name"
                          maxLength={100}
                          defaultValue={
                            editingAccount?.name || ''
                          }
                          required
                          className={fieldClass}
                        />
                      </Field>

                      <Field label="EMAIL ADDRESS">
                        <input
                          name="email"
                          type="email"
                          maxLength={254}
                          autoComplete="off"
                          defaultValue={
                            editingAccount?.email || ''
                          }
                          required
                          className={fieldClass}
                        />
                      </Field>

                      <Field label="ACCOUNT ROLE">
                        <select
                          name="role"
                          defaultValue={
                            editingAccount?.role || 'EDITOR'
                          }
                          className={fieldClass}
                        >
                          <option value="EDITOR">
                            Editor
                          </option>

                          <option value="ADMIN">
                            Administrator
                          </option>
                        </select>
                      </Field>

                      <PasswordField
                        label={
                          editingAccount
                            ? 'RESET PASSWORD (OPTIONAL)'
                            : 'TEMPORARY PASSWORD'
                        }
                        name="password"
                        temporary
                        required={!editingAccount}
                      />

                    </div>

                    <p className="text-xs leading-6 text-gray-500">
                      The employee must change the
                      temporary password at their
                      next login.
                      {editingAccount &&
                        ' Leave the password field empty to keep their existing password.'}
                    </p>

                    {editingAccount && (
                      <label className="flex items-center gap-3 text-sm">
                        <input
                          type="checkbox"
                          name="isActive"
                          defaultChecked={
                            editingAccount.isActive
                          }
                          className="h-4 w-4 accent-black"
                        />

                        Active account
                      </label>
                    )}
                  </>

                )}

                {/* OWNER VERIFICATION */}

                <div className="border-t border-gray-200 pt-4">
                  <PasswordField
                    label="CONFIRM OWNER PASSWORD"
                    name="currentPassword"
                  />
                </div>

                <div className="flex flex-wrap gap-3">

                  <button
                    type="submit"
                    disabled={busy}
                    className={
                      editor.mode === 'remove'
                        ? `${primaryClass} !bg-red-700 hover:!bg-red-800`
                        : primaryClass
                    }
                  >
                    {busy && (
                      <Loader2
                        size={16}
                        className="animate-spin"
                      />
                    )}

                    {editor.mode === 'create'
                      ? 'CREATE ACCOUNT'
                      : editor.mode === 'remove'
                        ? 'REMOVE ACCOUNT'
                        : 'SAVE CHANGES'}
                  </button>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      setEditor(null)
                    }
                    className={secondaryClass}
                  >
                    CANCEL
                  </button>

                </div>

              </fieldset>

            </form>
          )}

          {/* ACCOUNT CARDS */}

          <div className="grid gap-4 xl:grid-cols-2">

            {[...accounts]
              .sort((a, b) =>
                Number(b.role === 'OWNER') -
                Number(a.role === 'OWNER')
              )
              .map((account) => {

                const protectedOwner =
                  account.role === 'OWNER';

                return (
                  <article
                    key={account.id}
                    className={cardClass}
                  >

                    <div className="flex items-center gap-3">

                      <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
                        protectedOwner
                          ? 'bg-[#f5efe6] text-[#977447]'
                          : 'bg-gray-100 text-gray-600'
                      }`}>
                        {protectedOwner
                          ? <ShieldCheck size={22} />
                          : <User size={21} />}
                      </div>

                      <div className="min-w-0 flex-1">
                        <p className="break-words font-semibold">
                          {account.name}
                        </p>

                        <p className="mt-1 break-all text-xs text-gray-500">
                          {account.email}
                        </p>
                      </div>

                      {protectedOwner && (
                        <LockKeyhole
                          size={18}
                          className="shrink-0 text-[#977447]"
                        />
                      )}

                    </div>

                    <div className="mt-4 flex flex-wrap items-center gap-2">

                      <span className="rounded bg-gray-100 px-2 py-1 text-[10px] font-bold">
                        {account.role}
                      </span>

                      <span className={`rounded px-2 py-1 text-[10px] font-bold ${
                        account.isActive
                          ? 'bg-green-100 text-green-700'
                          : 'bg-gray-200 text-gray-700'
                      }`}>
                        {account.isActive
                          ? 'ACTIVE'
                          : 'DISABLED'}
                      </span>

                      {account.mustChangePassword && (
                        <span className="rounded bg-amber-100 px-2 py-1 text-[10px] font-bold text-amber-800">
                          PASSWORD SETUP PENDING
                        </span>
                      )}

                    </div>

                    <div className="mt-5 border-t border-gray-100 pt-4">

                      {protectedOwner ? (

                        <>
                          <p className="mb-3 text-xs leading-6 text-gray-500">
                            Permanent account. Cannot
                            be deleted, disabled or demoted.
                          </p>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              changeTab('profile')
                            }
                            className={secondaryClass}
                          >
                            MANAGE MY ACCOUNT
                          </button>
                        </>

                      ) : (

                        <div className="flex flex-wrap gap-2">

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              openEditor({
                                mode: 'edit',
                                account,
                              })
                            }
                            className={secondaryClass}
                          >
                            <Pencil size={15} />

                            Edit / Manage
                          </button>

                          <button
                            type="button"
                            disabled={busy}
                            onClick={() =>
                              openEditor({
                                mode: 'remove',
                                account,
                              })
                            }
                            className="inline-flex min-h-10 items-center gap-2 rounded border border-red-200 px-3 py-2 text-xs font-medium text-red-600 hover:bg-red-50 disabled:opacity-50"
                          >
                            <Trash2 size={15} />

                            Remove
                          </button>

                        </div>

                      )}

                    </div>

                  </article>
                );
              })}

          </div>

        </>

      ) : (

        /* ==================================
           PERSONAL ACCOUNT SETTINGS
        ================================== */

        <div className="grid gap-5 xl:grid-cols-2">

          {/* PROFILE */}

          <div className={cardClass}>

            <div className="mb-5 flex items-center gap-3">
              <ShieldCheck
                size={25}
                className="text-[#977447]"
              />

              <div>
                <h2 className="font-semibold">
                  {isOwner
                    ? 'Owner Account'
                    : 'My Profile'}
                </h2>

                <p className="text-xs text-gray-500">
                  {isOwner
                    ? 'Permanent · Protected'
                    : viewer.role}
                </p>
              </div>
            </div>

            <form
              onSubmit={submitProfile}
              className="space-y-4"
            >    
              <Field label="FULL NAME">
                <input
                  name="name"
                  defaultValue={viewer.name}
                  maxLength={100}
                  disabled={!isOwner || busy}
                  required
                  className={fieldClass}
                />
              </Field>

              <Field label="EMAIL ADDRESS">
                <input
                  name="email"
                  type="email"
                  defaultValue={viewer.email}
                  maxLength={254}
                  disabled={!isOwner || busy}
                  required
                  className={fieldClass}
                />
              </Field>

              <Field label="ACCOUNT ROLE">
                <input
                  value={viewer.role}
                  readOnly
                  className={`${fieldClass} !bg-gray-100`}
                />
              </Field>

              {isOwner ? (

                <>
                  <div className="rounded border border-[#e5d8c5] bg-[#faf7f1] p-3 text-xs leading-6 text-[#806039]">
                    Your Owner account is permanently
                    protected. Changing your email or
                    name will not change your ownership
                    or permissions.
                  </div>

                  <PasswordField
                    label="CURRENT PASSWORD"
                    name="currentPassword"
                  />

                  <p className="text-xs leading-6 text-gray-500">
                    Updating your profile will revoke
                    all existing login sessions.
                    Sign in again using your updated
                    email address.
                  </p>

                  <button
                    type="submit"
                    disabled={busy}
                    className={`${primaryClass} w-full`}
                  >
                    {busy && (
                      <Loader2
                        size={16}
                        className="animate-spin"
                      />
                    )}

                    UPDATE PROFILE
                  </button>
                </>

              ) : (

                <p className="text-xs leading-6 text-gray-500">
                  Contact the Owner to update your
                  name, email address or account role.
                </p>

              )}

            </form>

          </div>

          {/* CHANGE ACCOUNT PASSWORD */}

          <div className={cardClass}>

            <div className="mb-5 flex items-center gap-3">

              <LockKeyhole
                size={25}
                className="text-[#977447]"
              />

              <div>
                <h2 className="font-semibold">
                  Change Password
                </h2>

                <p className="text-xs text-gray-500">
                  Update your account credentials.
                </p>
              </div>

            </div>

            <form
              onSubmit={submitPassword}
              className="space-y-4"
            >

              <fieldset
                disabled={busy}
                className="space-y-4"
              >

                <PasswordField
                  label="CURRENT PASSWORD"
                  name="currentPassword"
                />

                <PasswordField
                  label="NEW PASSWORD"
                  name="password"
                  temporary
                />

                <PasswordField
                  label="CONFIRM NEW PASSWORD"
                  name="confirmPassword"
                  temporary
                />

                {/* PASSWORD REQUIREMENTS */}

                <div className="rounded border border-gray-200 bg-gray-50 p-4">

                  <p className="mb-2 text-xs font-semibold text-gray-800">
                    Password Requirements
                  </p>

                  <ul className="space-y-2 text-xs leading-5 text-gray-500">

                    <li>
                      Minimum 15 characters.
                    </li>

                    <li>
                      Maximum 72 UTF-8 bytes.
                    </li>

                    <li>
                      Must differ from your current password.
                    </li>

                    <li>
                      Use a unique password that is not
                      shared with another account.
                    </li>

                  </ul>

                </div>

                {/* SESSION REVOCATION NOTICE */}

                <div className="flex items-start gap-3 rounded border border-[#e5d8c5] bg-[#faf7f1] p-3">

                  <ShieldCheck
                    size={18}
                    className="mt-0.5 shrink-0 text-[#977447]"
                  />

                  <p className="text-xs leading-6 text-[#806039]">
                    All existing sessions will be revoked
                    after changing your password.
                    You will need to sign in again
                    on every device.
                  </p>

                </div>

                <button
                  type="submit"
                  disabled={busy}
                  className={`${primaryClass} w-full`}
                >
                  {busy && (
                    <Loader2
                      size={16}
                      className="animate-spin"
                    />
                  )}

                  CHANGE PASSWORD

                </button>

              </fieldset>

            </form>

          </div>

        </div>

      )}

    </div>
  );
}