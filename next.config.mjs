/** @type {import('next').NextConfig} */
const isDev = process.env.NODE_ENV === 'development';

// In production, 'unsafe-eval' (arbitrary JS string evaluation) is strictly forbidden.
// 'wasm-unsafe-eval' is scoped strictly to WebAssembly compilation for Three.js Meshopt/Draco decoders.
// 'unsafe-inline' for script-src is retained solely because Next.js App Router injects inline bootstrap hydration chunks.
const cspHeader = `
  default-src 'self';
  script-src 'self' 'wasm-unsafe-eval' ${isDev ? "'unsafe-eval'" : ''} 'unsafe-inline';
  style-src 'self' 'unsafe-inline';
  img-src 'self' data: blob:;
  font-src 'self' data:;
  connect-src 'self' blob: ws://127.0.0.1:3101 ws://localhost:3101 wss://127.0.0.1:3101 wss://localhost:3101;
  worker-src 'self' blob:;
  object-src 'none';
  frame-ancestors 'none';
  base-uri 'self';
  form-action 'self';
`.replace(/\s{2,}/g, ' ').trim();

const isGhPages = process.env.GITHUB_PAGES === 'true';

const nextConfig = {
  // `npm run verify` builds into a separate directory so it can run beside `next dev`.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  ...(isGhPages ? { output: 'export', basePath: '/Cardissect', images: { unoptimized: true } } : {}),
  env: {
    NEXT_PUBLIC_QA: process.env.NEXT_PUBLIC_QA || '',
    NEXT_PUBLIC_BASE_PATH: isGhPages ? '/Cardissect' : '',
  },
  ...(isGhPages
    ? {}
    : {
        async headers() {
    return [
      {
        source: '/models/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/benchmarks/:path*',
        headers: [
          {
            key: 'Cache-Control',
            value: 'public, max-age=31536000, immutable',
          },
        ],
      },
      {
        source: '/:path*',
        headers: [
          {
            key: 'Content-Security-Policy',
            value: cspHeader,
          },
          {
            key: 'Strict-Transport-Security',
            value: 'max-age=63072000; includeSubDomains; preload',
          },
          {
            key: 'X-Frame-Options',
            value: 'DENY',
          },
          {
            key: 'X-Content-Type-Options',
            value: 'nosniff',
          },
          {
            key: 'Referrer-Policy',
            value: 'strict-origin-when-cross-origin',
          },
          {
            key: 'Permissions-Policy',
            value: 'camera=(), microphone=(), geolocation=(), interest-cohort=()',
          },
        ],
      },
    ];
  },
      }),
};

export default nextConfig;
