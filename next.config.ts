import type { NextConfig } from 'next';

// ENVIRONMENT CONFIGURATION

const isDevelopment =
  process.env.NODE_ENV === 'development';

const isVercel =
  process.env.VERCEL === '1';

// CONTENT SECURITY POLICY

const contentSecurityPolicy = [
  "default-src 'self'",

  isDevelopment
    ? "script-src 'self' 'unsafe-inline' 'unsafe-eval'"
    : "script-src 'self' 'unsafe-inline'",

  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",

  "img-src 'self' https: data: blob:",

  "font-src 'self' https: data:",

  isDevelopment
    ? "connect-src 'self' ws: wss:"
    : "connect-src 'self'",

  "object-src 'none'",

  "base-uri 'self'",

  "form-action 'self'",

  "frame-ancestors 'none'",

  "frame-src 'none'",

  "worker-src 'self' blob:",

  "manifest-src 'self'",
].join('; ');

// GLOBAL SECURITY HEADERS

const securityHeaders = [
  {
    key: 'X-Content-Type-Options',
    value: 'nosniff',
  },

  {
    key: 'X-Frame-Options',
    value: 'DENY',
  },

  {
    key: 'Referrer-Policy',
    value: 'strict-origin-when-cross-origin',
  },

  {
    key: 'Permissions-Policy',
    value: [
      'camera=()',
      'microphone=()',
      'geolocation=()',
      'payment=()',
      'usb=()',
    ].join(', '),
  },

  {
    key: 'Content-Security-Policy',
    value: contentSecurityPolicy,
  },

  {
    key: 'X-Permitted-Cross-Domain-Policies',
    value: 'none',
  },

  {
    key: 'Cross-Origin-Opener-Policy',
    value: 'same-origin',
  },
];

// HTTPS PROTECTION FOR VERCEL PRODUCTION

if (!isDevelopment && isVercel) {
  securityHeaders.push({
    key: 'Strict-Transport-Security',

    value: 'max-age=31536000',
  });
}

// NEXT.JS CONFIGURATION

const nextConfig: NextConfig = {
  poweredByHeader: false,

  reactStrictMode: true,

  productionBrowserSourceMaps: false,

  // ALLOWED LOCAL DEVELOPMENT ORIGINS

  allowedDevOrigins: [
  '10.15.179.43',
  '10.98.196.43',
],

  // APPLY GLOBAL SECURITY HEADERS

  async headers() {
    return [
      {
        source: '/:path*',

        headers: securityHeaders,
      },
    ];
  },
};

export default nextConfig;