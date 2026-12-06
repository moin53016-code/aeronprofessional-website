import {
  NextResponse,
  type NextRequest,
} from 'next/server';

import {
  COOKIE_NAME,
  verifySessionToken,
} from '@/lib/session-config';

import {
  csrfGuard,
} from '@/lib/csrf';

// DEVELOPMENT ENVIRONMENT

const IS_DEVELOPMENT =
  process.env.NODE_ENV === 'development';

// SECURE ADMIN RESPONSE HEADERS

function preventCaching(
  response: NextResponse
): NextResponse {
  response.headers.set(
    'Cache-Control',
    'no-store, no-cache, must-revalidate, private'
  );

  response.headers.set(
    'Pragma',
    'no-cache'
  );

  response.headers.set(
    'Expires',
    '0'
  );

  response.headers.set(
    'X-Robots-Tag',
    'noindex, nofollow, noarchive'
  );

  response.headers.set(
    'X-Content-Type-Options',
    'nosniff'
  );

  return response;
}

// CREATE NONCE FOR ADMIN PAGE CSP

function createNonce(): string {
  const bytes = crypto.getRandomValues(
    new Uint8Array(16)
  );

  return btoa(
    String.fromCharCode(...bytes)
  );
}

// ADMIN CONTENT SECURITY POLICY

function createAdminCsp(
  nonce: string
): string {
  return [
    "default-src 'self'",

    `script-src 'self' 'nonce-${nonce}' 'strict-dynamic'`,

    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",

    "img-src 'self' https: data: blob:",

    "font-src 'self' https: data:",

    "connect-src 'self'",

    "object-src 'none'",

    "base-uri 'self'",

    "form-action 'self'",

    "frame-ancestors 'none'",

    "frame-src 'none'",

    "worker-src 'self' blob:",

    "manifest-src 'self'",
  ].join('; ');
}

// FORWARD AUTHORIZED REQUEST

function forwardRequest(
  requestHeaders: Headers,
  isApi: boolean
): NextResponse {
  let csp: string | null = null;

  // STRICT NONCE-BASED CSP FOR PRODUCTION
  // ADMIN HTML PAGES

  if (!isApi && !IS_DEVELOPMENT) {
    const nonce = createNonce();

    csp = createAdminCsp(
      nonce
    );

    requestHeaders.set(
      'x-nonce',
      nonce
    );

    requestHeaders.set(
      'Content-Security-Policy',
      csp
    );
  }

  const response =
    NextResponse.next({
      request: {
        headers: requestHeaders,
      },
    });

  if (csp) {
    response.headers.set(
      'Content-Security-Policy',
      csp
    );
  }

  return preventCaching(
    response
  );
}

// HANDLE UNAUTHORIZED REQUESTS

function unauthorized(
  request: NextRequest,
  isApi: boolean
): NextResponse {
  const response = isApi

    ? NextResponse.json(
        {
          success: false,

          error:
            'Unauthorized. Please log in.',
        },

        {
          status: 401,
        }
      )

    : NextResponse.redirect(
        new URL(
          '/admin/login',
          request.url
        )
      );

  // CLEAR INVALID SESSION COOKIE

  response.cookies.set(
    COOKIE_NAME,

    '',

    {
      httpOnly: true,

      secure:
        process.env.NODE_ENV === 'production',

      sameSite: 'strict',

      maxAge: 0,

      expires: new Date(0),

      path: '/',
    }
  );

  return preventCaching(
    response
  );
}

// MAIN SECURITY MIDDLEWARE

export async function middleware(
  request: NextRequest
) {
  const { pathname } =
    request.nextUrl;

  const isApi =
    pathname === '/api/admin' ||
    pathname.startsWith('/api/admin/');

  const isAdmin =
    pathname === '/admin' ||
    pathname.startsWith('/admin/');

  // NEVER PROTECT PUBLIC WEBSITE ROUTES

  if (!isApi && !isAdmin) {
    return NextResponse.next();
  }

  const requestHeaders =
    new Headers(
      request.headers
    );

  // REMOVE CLIENT-SUPPLIED INTERNAL HEADERS

  requestHeaders.delete(
    'x-aeron-login-page'
  );

  requestHeaders.delete(
    'x-nonce'
  );

  requestHeaders.delete(
    'content-security-policy'
  );

  // GLOBAL CSRF PROTECTION FOR ADMIN APIS

  if (isApi) {
    const denied =
      csrfGuard(request);

    if (denied) {
      return preventCaching(
        denied
      );
    }
  }

  // ALLOW ADMIN LOGIN PAGE

  if (pathname === '/admin/login') {
    requestHeaders.set(
      'x-aeron-login-page',
      'true'
    );

    return forwardRequest(
      requestHeaders,
      false
    );
  }

  // ALLOW AUTHENTICATION ENDPOINTS
  // AFTER CSRF VALIDATION

  if (
    pathname === '/api/admin/auth/login' ||
    pathname === '/api/admin/auth/logout'
  ) {
    return forwardRequest(
      requestHeaders,
      true
    );
  }

  // VERIFY SESSION COOKIE

  const token =
    request.cookies.get(
      COOKIE_NAME
    )?.value;

  if (!token) {
    return unauthorized(
      request,
      isApi
    );
  }

  try {
    const session =
      await verifySessionToken(
        token
      );

    if (!session) {
      return unauthorized(
        request,
        isApi
      );
    }

    // SERVER-SIDE DATABASE SESSION AND
    // PERMISSION CHECKS REMAIN MANDATORY

    return forwardRequest(
      requestHeaders,
      isApi
    );

  } catch {
    console.error(
      '[SECURITY] Admin session verification failed.'
    );

    return unauthorized(
      request,
      isApi
    );
  }
}

// PROTECT ADMIN ROUTES ONLY

export const config = {
  matcher: [
    '/admin/:path*',
    '/api/admin/:path*',
  ],
};