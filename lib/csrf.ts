import 'server-only';

import {
  NextRequest,
  NextResponse,
} from 'next/server';

// SAFE HTTP METHODS

const SAFE_METHODS = new Set([
  'GET',
  'HEAD',
  'OPTIONS',
]);

// DEVELOPMENT ENVIRONMENT

const IS_DEVELOPMENT =
  process.env.NODE_ENV === 'development';

// STRICT ORIGIN VALIDATION

function normalizeOrigin(
  value: string
): string | null {
  try {
    const url = new URL(
      value.trim()
    );

    if (
      url.protocol !== 'https:' &&
      url.protocol !== 'http:'
    ) {
      return null;
    }

    // PRODUCTION ORIGINS MUST USE HTTPS

    if (
      !IS_DEVELOPMENT &&
      url.protocol !== 'https:'
    ) {
      return null;
    }

    // REJECT INVALID ORIGIN COMPONENTS

    if (
      !url.hostname ||
      url.username ||
      url.password ||
      url.pathname !== '/' ||
      url.search ||
      url.hash
    ) {
      return null;
    }

    return url.origin;

  } catch {
    return null;
  }
}

// GET TRUSTED ORIGINS

function getAllowedOrigins(
  request: NextRequest
): Set<string> {
  const allowedOrigins =
    new Set<string>();

  const configuredOrigins =
    process.env.ADMIN_ALLOWED_ORIGINS;

  if (configuredOrigins?.trim()) {
    for (
      const value of configuredOrigins.split(',')
    ) {
      const origin = normalizeOrigin(
        value
      );

      if (origin) {
        allowedOrigins.add(
          origin
        );
      }
    }

    return allowedOrigins;
  }

  // DEVELOPMENT-ONLY FALLBACK

  if (IS_DEVELOPMENT) {
    const currentOrigin =
      normalizeOrigin(
        request.nextUrl.origin
      );

    if (currentOrigin) {
      allowedOrigins.add(
        currentOrigin
      );
    }
  }

  // PRODUCTION FAILS CLOSED IF ORIGINS
  // HAVE NOT BEEN CONFIGURED

  return allowedOrigins;
}

// VERIFY CSRF SAFETY

export function isCsrfSafe(
  request: NextRequest
): boolean {
  const method =
    request.method.toUpperCase();

  if (SAFE_METHODS.has(method)) {
    return true;
  }

  // BLOCK CROSS-SITE BROWSER REQUESTS

  const fetchSite =
    request.headers.get(
      'sec-fetch-site'
    );

  if (fetchSite === 'cross-site') {
    return false;
  }

  // REQUIRE AN ORIGIN HEADER

  const rawOrigin =
    request.headers.get(
      'origin'
    );

  if (
    !rawOrigin ||
    rawOrigin === 'null'
  ) {
    return false;
  }

  const requestOrigin =
    normalizeOrigin(
      rawOrigin
    );

  if (!requestOrigin) {
    return false;
  }

  const allowedOrigins =
    getAllowedOrigins(
      request
    );

  return allowedOrigins.has(
    requestOrigin
  );
}

// SECURE CSRF DENIED RESPONSE

export function csrfDeniedResponse():
  NextResponse {
  return NextResponse.json(
    {
      success: false,

      error:
        'Forbidden request origin.',
    },

    {
      status: 403,

      headers: {
        'Cache-Control':
          'no-store, no-cache, must-revalidate, private',

        'Pragma':
          'no-cache',

        'Expires':
          '0',

        'X-Content-Type-Options':
          'nosniff',
      },
    }
  );
}

// CENTRALIZED CSRF GUARD

export function csrfGuard(
  request: NextRequest
): NextResponse | null {
  if (!isCsrfSafe(request)) {
    return csrfDeniedResponse();
  }

  return null;
}