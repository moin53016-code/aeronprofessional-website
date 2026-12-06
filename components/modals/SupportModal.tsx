'use client';

import React, {
  useEffect,
  useState,
} from 'react';

import {
  X,
  ShieldCheck,
  ChevronDown,
  ChevronUp,
  PackageCheck,
  FileText,
  ArrowUpRight,
  Check,
} from 'lucide-react';

import type { SiteSettings } from '@/types';

import ContactCards from
  '@/components/customer-care/ContactCards';

import {
  resolveWhatsAppHref,
  resolveWarrantyHref,
  createEmailHref,
} from '@/lib/support-links';

// SUPPORT TAB TYPES

export type SupportTab =
  | 'contact'
  | 'faqs'
  | 'warranty'
  | 'bulk'
  | null;

type ActiveSupportTab =
  Exclude<SupportTab, null>;

interface SupportModalProps {
  activeTab: SupportTab;
  onClose: () => void;
  settings: SiteSettings;

  faqs?: Array<{
    question: string;
    answer: string;
  }>;
}

// SUPPORT TABS

const tabs: {
  id: ActiveSupportTab;
  label: string;
}[] = [
  {
    id: 'contact',
    label: 'Contact Us',
  },
  {
    id: 'faqs',
    label: 'FAQs',
  },
  {
    id: 'warranty',
    label: 'Warranty',
  },
  {
    id: 'bulk',
    label: 'Salon & Bulk Orders',
  },
];

const buttonClass =
  'btn btn-dark flex w-full items-center justify-center gap-2 text-center';

// MAIN SUPPORT MODAL

export const SupportModal: React.FC<
  SupportModalProps
> = ({
  activeTab,
  onClose,
  settings,
  faqs,
}) => {
  const [currentTab, setCurrentTab] =
    useState<ActiveSupportTab>(
      activeTab ?? 'contact'
    );

  const [openFaq, setOpenFaq] =
    useState<string | null>(null);

  // SYNC OPENED SUPPORT TAB

  useEffect(() => {
    if (activeTab) {
      setCurrentTab(activeTab);
      setOpenFaq(null);
    }
  }, [activeTab]);

  // CLOSE ON ESCAPE KEY

  useEffect(() => {
    if (!activeTab) return;

    function handleKeyDown(
      event: KeyboardEvent
    ) {
      if (event.key === 'Escape') {
        onClose();
      }
    }

    window.addEventListener(
      'keydown',
      handleKeyDown
    );

    return () => {
      window.removeEventListener(
        'keydown',
        handleKeyDown
      );
    };
  }, [activeTab, onClose]);

  if (!activeTab) return null;

  // CENTRALIZED ADMIN CONTACT SETTINGS

  const whatsappHref =
    resolveWhatsAppHref(settings);

  const warrantyHref =
    resolveWarrantyHref(settings);

  const emailHref =
    createEmailHref(settings.supportEmail);

  // USE ONLY ADMIN CONFIGURED ACTIVE FAQS

  const faqList = faqs ?? [];

  return (
    <div
      className="modal"
      role="dialog"
      aria-modal="true"
      aria-label="AERON Customer Support"
    >

      <div
        className="overlay"
        onClick={onClose}
      />

      <div className="modal-panel z-[81] max-w-2xl p-6 md:p-8">

        {/* CLOSE BUTTON */}

        <button
          type="button"
          className="absolute right-4 top-4 z-10 bg-white p-2 transition hover:bg-gray-100"
          aria-label="Close dialog"
          onClick={onClose}
        >
          <X size={20} />
        </button>

        {/* SUPPORT NAVIGATION */}

        <div className="mb-6 flex gap-2 overflow-x-auto border-b border-[#e5e1d9] pr-8 text-xs font-bold uppercase tracking-wider md:gap-6">

          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              aria-pressed={
                currentTab === tab.id
              }
              onClick={() => {
                setCurrentTab(tab.id);
                setOpenFaq(null);
              }}
              className={`whitespace-nowrap border-b-2 pb-3 transition ${
                currentTab === tab.id
                  ? 'border-black text-black'
                  : 'border-transparent text-gray-400 hover:text-black'
              }`}
            >
              {tab.label}
            </button>
          ))}

        </div>

        {/* CONTACT US */}

        {currentTab === 'contact' && (
          <div>

            <p className="tag">
              GET IN TOUCH
            </p>

            <h2 className="serif mb-3 mt-1 text-3xl">
              Customer Support
            </h2>

            <p className="mb-6 text-sm leading-6 text-gray-600">
              Have questions about an AERON tool?
              Contact our team using the available
              options below.
            </p>

            <ContactCards settings={settings} />

          </div>
        )}

        {/* FAQ SECTION */}

        {currentTab === 'faqs' && (
          <div>

            <p className="tag">
              HELP & ASSISTANCE
            </p>

            <h2 className="serif mb-4 mt-1 text-3xl">
              Frequently Asked Questions
            </h2>

            {faqList.length === 0 ? (

              <div className="border border-[#e5e1d9] bg-[#faf8f5] p-6 text-center">

                <p className="text-sm font-semibold">
                  No FAQs available right now.
                </p>

                <p className="mt-2 text-xs leading-6 text-gray-500">
                  Contact our customer care team
                  for assistance.
                </p>

                <button
                  type="button"
                  onClick={() =>
                    setCurrentTab('contact')
                  }
                  className="mt-3 text-xs font-semibold text-[#987345] underline"
                >
                  Contact Us
                </button>

              </div>

            ) : (

              <div className="divide-y divide-[#eee]">

                {faqList.map((faq, index) => {
                  const key =
                    `${index}-${faq.question}-${faq.answer}`;

                  const expanded =
                    openFaq === key;

                  return (
                    <div
                      key={key}
                      className="py-3"
                    >

                      <button
                        type="button"
                        aria-expanded={expanded}
                        aria-controls={`support-faq-${index}`}
                        onClick={() =>
                          setOpenFaq(
                            expanded ? null : key
                          )
                        }
                        className="flex w-full items-center justify-between gap-3 py-2 text-left text-sm font-semibold transition hover:text-[#9e7b50]"
                      >

                        <span className="break-words">
                          {faq.question}
                        </span>

                        {expanded ? (
                          <ChevronUp
                            size={16}
                            className="shrink-0"
                          />
                        ) : (
                          <ChevronDown
                            size={16}
                            className="shrink-0"
                          />
                        )}

                      </button>

                      {expanded && (
                        <p
                          id={`support-faq-${index}`}
                          className="whitespace-pre-wrap break-words pb-2 pr-4 text-xs leading-6 text-gray-600"
                        >
                          {faq.answer}
                        </p>
                      )}

                    </div>
                  );
                })}

              </div>

            )}

          </div>
        )}

        {/* WARRANTY SUPPORT */}

        {currentTab === 'warranty' && (
          <div>

            <p className="tag">
              PEACE OF MIND
            </p>

            <h2 className="serif mb-3 mt-1 text-3xl">
              Warranty & Service
            </h2>

            <p className="mb-6 text-sm leading-6 text-gray-600">
              Contact our support team for assistance
              with your AERON product.
            </p>

            <div className="mb-6 space-y-4 border border-[#e5e1d9] bg-[#faf8f5] p-5 text-xs leading-6 text-gray-700">

              <div className="flex items-start gap-3">

                <FileText
                  size={18}
                  className="mt-0.5 shrink-0 text-[#a88556]"
                />

                <span>
                  <b>Step 1:</b> Keep your proof of
                  purchase and order details available.
                </span>

              </div>

              <div className="flex items-start gap-3">

                <PackageCheck
                  size={18}
                  className="mt-0.5 shrink-0 text-[#a88556]"
                />

                <span>
                  <b>Step 2:</b> Share your product model
                  and describe the issue.
                </span>

              </div>

              <div className="flex items-start gap-3">

                <ShieldCheck
                  size={18}
                  className="mt-0.5 shrink-0 text-[#a88556]"
                />

                <span>
                  <b>Step 3:</b> Our support team will
                  explain the applicable next steps.
                </span>

              </div>

            </div>

            <p className="mb-5 text-xs leading-6 text-gray-500">
              Warranty eligibility is subject to
              the terms applicable to your product.
            </p>

            {warrantyHref ? (

              <a
                href={warrantyHref}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass}
              >
                REQUEST WARRANTY SUPPORT
                <ArrowUpRight size={15} />
              </a>

            ) : emailHref ? (

              <a
                href={emailHref}
                className={buttonClass}
              >
                EMAIL SUPPORT
              </a>

            ) : (

              <p className="text-sm text-gray-500">
                Warranty support is temporarily
                unavailable.
              </p>

            )}

          </div>
        )}

        {/* SALON AND BULK ORDERS */}

        {currentTab === 'bulk' && (
          <div>

            <p className="tag">
              B2B & TRADE PARTNERS
            </p>

            <h2 className="serif mb-3 mt-1 text-3xl">
              Salon & Wholesale Inquiries
            </h2>

            <p className="mb-6 text-sm leading-6 text-gray-600">
              Connect with AERON for professional
              salon, wholesale and distribution enquiries.
            </p>

            <div className="mb-6 space-y-3 border border-[#e5e1d9] bg-[#faf8f5] p-5">

              {[
                'Salon equipment enquiries',
                'Wholesale purchases',
                'Distributor enquiries',
                'Beauty academy requirements',
              ].map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 text-xs leading-6 text-gray-600"
                >

                  <Check
                    size={15}
                    className="shrink-0 text-[#987345]"
                  />

                  {item}

                </div>
              ))}

            </div>

            {whatsappHref ? (

              <a
                href={whatsappHref}
                target="_blank"
                rel="noopener noreferrer"
                className={buttonClass}
              >
                START AN ENQUIRY
                <ArrowUpRight size={15} />
              </a>

            ) : emailHref ? (

              <a
                href={emailHref}
                className={buttonClass}
              >
                EMAIL OUR TEAM
              </a>

            ) : (

              <p className="text-sm text-gray-500">
                Enquiries are temporarily unavailable.
              </p>

            )}

          </div>
        )}

      </div>

    </div>
  );
};

export default SupportModal;