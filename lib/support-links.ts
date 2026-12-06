import type { SiteSettings } from '@/types';

// TRUSTED WHATSAPP HOSTS

const WHATSAPP_HOSTS = new Set([
  'wa.me',
  'api.whatsapp.com',
  'web.whatsapp.com',
  'whatsapp.com',
  'www.whatsapp.com',
]);

// SAFE HTTPS URL

export function getSafeHttpsUrl(
  value?: string | null
): string {
  const input = value?.trim() ?? '';

  if (
    !input ||
    input.length > 2048 ||
    /[\x00-\x20\x7F\\]/.test(input)
  ) {
    return '';
  }

  try {
    const url = new URL(input);

    if (
      url.protocol !== 'https:' ||
      !url.hostname ||
      url.username ||
      url.password ||
      url.port
    ) {
      return '';
    }

    return url.toString();
  } catch {
    return '';
  }
}

// NORMALIZE WHATSAPP NUMBER

export function normalizeWhatsAppNumber(
  value?: string | null
): string {
  const number = (value ?? '')
    .trim()
    .replace(/[\s()+-]/g, '');

  return /^[1-9]\d{7,14}$/.test(number)
    ? number
    : '';
}

// FORMAT WHATSAPP NUMBER FOR DISPLAY

export function formatWhatsAppNumber(
  value?: string | null
): string {
  const number = normalizeWhatsAppNumber(value);

  if (!number) return '';

  if (/^91\d{10}$/.test(number)) {
    return `+91 ${number.slice(2, 7)} ${number.slice(7)}`;
  }

  return `+${number}`;
}

// VALIDATE ADMIN CONFIGURED WHATSAPP URL

export function getSafeWhatsAppUrl(
  value?: string | null
): string {
  const safeUrl = getSafeHttpsUrl(value);

  if (!safeUrl) return '';

  const url = new URL(safeUrl);

  return WHATSAPP_HOSTS.has(
    url.hostname.toLowerCase()
  )
    ? safeUrl
    : '';
}

// GENERATE WHATSAPP CHAT LINK

export function createWhatsAppLink(
  number: string,
  message = ''
): string {
  const normalized =
    normalizeWhatsAppNumber(number);

  if (!normalized) return '';

  const url = new URL(
    `https://wa.me/${normalized}`
  );

  if (message.trim()) {
    url.searchParams.set(
      'text',
      message.trim()
    );
  }

  return url.toString();
}

// CHECK DIRECT CHAT URL

function isDirectWhatsAppChat(
  url: URL
): boolean {
  if (url.hostname === 'wa.me') {
    return /^\/[1-9]\d{7,14}\/?$/.test(
      url.pathname
    );
  }

  return (
    (
      url.hostname === 'api.whatsapp.com' ||
      url.hostname === 'web.whatsapp.com'
    ) &&
    /^\/send\/?$/.test(url.pathname) &&
    Boolean(
      normalizeWhatsAppNumber(
        url.searchParams.get('phone')
      )
    )
  );
}

// RESOLVE WHATSAPP LINK FROM ADMIN SETTINGS

export function resolveWhatsAppHref(
  settings: Pick<
    SiteSettings,
    'whatsappUrl' |
    'whatsappNumber' |
    'whatsappMessage'
  >
): string {
  const customUrl = getSafeWhatsAppUrl(
    settings.whatsappUrl
  );

  const message =
    settings.whatsappMessage?.trim() ?? '';

  // ALWAYS PRIORITIZE CONFIGURED CUSTOM URL

  if (customUrl) {
    const url = new URL(customUrl);

    // ADD DEFAULT MESSAGE TO DIRECT CHAT LINKS
    // ONLY IF THE CUSTOM LINK HAS NO MESSAGE

    if (
      message &&
      isDirectWhatsAppChat(url) &&
      !url.searchParams.get('text')?.trim()
    ) {
      url.searchParams.set('text', message);
    }

    return url.toString();
  }

  // FALLBACK TO CONFIGURED NUMBER AND MESSAGE

  return createWhatsAppLink(
    settings.whatsappNumber,
    message
  );
}

// RESOLVE WARRANTY SUPPORT LINK

export function resolveWarrantyHref(
  settings: SiteSettings
): string {
  return (
    getSafeHttpsUrl(
      settings.warrantySupportUrl
    ) ||
    resolveWhatsAppHref(settings)
  );
}

// VALIDATE AND GENERATE EMAIL LINK

export function createEmailHref(
  value?: string | null
): string {
  const email = value?.trim() ?? '';

  if (
    !email ||
    email.length > 254 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
    /[\x00-\x20\x7F]/.test(email)
  ) {
    return '';
  }

  return `mailto:${encodeURIComponent(email)
    .replace(/%40/g, '@')}`;
}