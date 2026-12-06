interface MarketplaceIdentity {
  name: string;
  slug: string;
}

// TRUSTED DIRECT MARKETPLACE DOMAINS

const MARKETPLACE_DOMAINS: Record<
  string,
  readonly string[]
> = {
  amazon: [
    'amazon.in',
    'amazon.com',
  ],

  flipkart: [
    'flipkart.com',
  ],

  nykaa: [
    'nykaa.com',
  ],

  myntra: [
    'myntra.com',
  ],

  meesho: [
    'meesho.com',
  ],

  ajio: [
    'ajio.com',
  ],

  snapdeal: [
    'snapdeal.com',
  ],

  tatacliq: [
    'tatacliq.com',
  ],
};

// IDENTIFY KNOWN MARKETPLACE

function identifyMarketplace(
  marketplace: MarketplaceIdentity
): string | null {
  const values = [
    marketplace.slug,
    marketplace.name,
  ].map((value) =>
    value
      .trim()
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
  );

  for (
    const brand of Object.keys(
      MARKETPLACE_DOMAINS
    )
  ) {
    if (
      values.some(
        (value) =>
          value === brand ||
          value.startsWith(`${brand}-`)
      )
    ) {
      return brand;
    }
  }

  return null;
}

// VALIDATE HTTPS URL

export function isValidMarketplaceHttpsUrl(
  value: string | null | undefined
): value is string {
  if (
    !value ||
    value.length > 2048
  ) {
    return false;
  }

  try {
    const url = new URL(
      value.trim()
    );

    return (
      url.protocol === 'https:' &&
      Boolean(url.hostname) &&
      !url.username &&
      !url.password &&
      !url.port &&
      !/[\x00-\x20\x7F]/.test(value)
    );

  } catch {
    return false;
  }
}

// VALIDATE MARKETPLACE DOMAIN

export function isValidMarketplaceUrl(
  value: string | null | undefined,

  marketplace: MarketplaceIdentity
): value is string {
  if (
    !isValidMarketplaceHttpsUrl(value)
  ) {
    return false;
  }

  const url = new URL(value);

  const brand =
    identifyMarketplace(marketplace);

  // PRESERVE CUSTOM MARKETPLACE SUPPORT

  if (!brand) {
    return true;
  }

  const allowedDomains =
    MARKETPLACE_DOMAINS[brand];

  const hostname =
    url.hostname.toLowerCase();

  return allowedDomains.some(
    (domain) =>
      hostname === domain ||
      hostname === `www.${domain}`
  );
}

// NORMALIZE VERIFIED MARKETPLACE URL

export function normalizeMarketplaceUrl(
  value: string | null | undefined,

  marketplace: MarketplaceIdentity
): string | null {
  if (
    !isValidMarketplaceUrl(
      value,
      marketplace
    )
  ) {
    return null;
  }

  return new URL(value).toString();
}
