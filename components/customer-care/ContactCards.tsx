'use client';

import { useState } from 'react';

import {
  MessageCircle,
  Mail,
  ArrowUpRight,
  Copy,
  Check,
} from 'lucide-react';

import type { SiteSettings } from '@/types';

import {
  resolveWhatsAppHref,
  formatWhatsAppNumber,
  createEmailHref,
} from '@/lib/support-links';

interface ContactCardsProps {
  settings: SiteSettings;
}

const cardClass =
  'group flex min-h-[210px] min-w-0 flex-col justify-between border border-[#e5dfd6] bg-[#faf9f6] p-5 transition-colors hover:border-[#b69870] sm:p-6';

const iconClass =
  'flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#eae1d4] text-[#937248]';

// COPY TEXT
// SUPPORT HTTPS AND LOCAL HTTP DEVELOPMENT

async function copyText(
  value: string
): Promise<boolean> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(value);
      return true;
    }
  } catch {
    // TRY LEGACY CLIPBOARD SUPPORT BELOW
  }

  const focusedElement =
    document.activeElement;

  const textarea =
    document.createElement('textarea');

  textarea.value = value;

  textarea.setAttribute('readonly', '');

  textarea.style.position = 'fixed';
  textarea.style.left = '-9999px';
  textarea.style.top = '0';

  document.body.appendChild(textarea);

  try {
    textarea.focus();
    textarea.select();

    textarea.setSelectionRange(
      0,
      textarea.value.length
    );

    return document.execCommand('copy');
  } catch {
    return false;
  } finally {
    textarea.remove();

    if (focusedElement instanceof HTMLElement) {
      focusedElement.focus();
    }
  }
}

// CONTACT CARDS

export default function ContactCards({
  settings,
}: ContactCardsProps) {
  const whatsappHref =
    resolveWhatsAppHref(settings);

  const whatsappNumber =
    formatWhatsAppNumber(
      settings.whatsappNumber
    );

  const supportEmail =
    settings.supportEmail?.trim() ?? '';

  const emailHref =
    createEmailHref(supportEmail);

  const [copiedEmail, setCopiedEmail] =
    useState('');

  const [copyError, setCopyError] =
    useState(false);

  const copied =
    copiedEmail === supportEmail &&
    Boolean(supportEmail);

  async function handleCopyEmail() {
    if (!emailHref) return;

    setCopyError(false);

    const successful =
      await copyText(supportEmail);

    if (successful) {
      setCopiedEmail(supportEmail);
    } else {
      setCopiedEmail('');
      setCopyError(true);
    }
  }

  return (
    <div className="grid min-w-0 gap-4 md:grid-cols-2">

      {/* WHATSAPP CONTACT CARD */}

      {whatsappHref && (
        <a
          href={whatsappHref}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Contact AERON on WhatsApp"
          className={cardClass}
        >

          <div className="flex items-start justify-between gap-3">

            <span className={iconClass}>
              <MessageCircle size={21} />
            </span>

            <ArrowUpRight
              size={19}
              className="text-[#9b7a51] transition-transform group-hover:-translate-y-1 group-hover:translate-x-1"
            />

          </div>

          <div className="mt-6">

            <h4 className="text-lg font-semibold">
              WhatsApp
            </h4>

            <p className="mt-2 text-xs leading-6 text-[#777067]">
              Message our team about your
              enquiry or product.
            </p>

            <p className="mt-4 break-words text-sm font-semibold text-[#987345]">
              {whatsappNumber ||
                'Chat on WhatsApp'}
            </p>

          </div>

        </a>
      )}

      {/* EMAIL CONTACT CARD */}

      {emailHref && (
        <div className={cardClass}>

          <a
            href={emailHref}
            aria-label="Send an email to AERON"
            className="self-start"
          >
            <span className={iconClass}>
              <Mail size={21} />
            </span>
          </a>

          <div className="mt-6 min-w-0">

            <h4 className="text-lg font-semibold">
              E-mail
            </h4>

            <p className="mt-2 text-xs leading-6 text-[#777067]">
              Send us your detailed question
              or support request.
            </p>

            {/* EMAIL WITH SMALL COPY ICON */}

            <div className="mt-4 flex min-w-0 flex-wrap items-center gap-1.5">

              <a
                href={emailHref}
                className="min-w-0 break-all text-sm font-semibold text-[#987345] underline-offset-4 hover:underline"
              >
                {supportEmail}
              </a>

              <button
                type="button"
                onClick={handleCopyEmail}
                aria-label={
                  copied
                    ? 'Email copied'
                    : 'Copy email address'
                }
                title={
                  copied
                    ? 'Copied'
                    : 'Copy email address'
                }
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-sm text-[#987345] transition hover:bg-[#eae1d4]"
              >

                {copied ? (
                  <Check
                    size={14}
                    className="text-green-700"
                  />
                ) : (
                  <Copy size={14} />
                )}

              </button>

            </div>

            {copied && (
              <p
                role="status"
                className="mt-1 text-[11px] text-green-700"
              >
                Email copied
              </p>
            )}

            {copyError && (
              <p
                role="alert"
                className="mt-1 text-[11px] text-[#777067]"
              >
                Unable to copy automatically.
                Select the email address to copy it.
              </p>
            )}

          </div>

        </div>
      )}

      {/* CONTACT OPTIONS UNAVAILABLE */}

      {!whatsappHref && !emailHref && (
        <div className="border border-[#e5dfd6] bg-[#faf9f6] p-6 text-sm leading-7 text-[#726c64] md:col-span-2">
          Contact options are temporarily unavailable.
          Please check again later.
        </div>
      )}

    </div>
  );
}