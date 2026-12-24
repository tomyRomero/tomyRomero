/** @type {import('next').NextConfig} */
const nextConfig = {
  images: {
    formats: ['image/avif', 'image/webp'],
  },
  // Older links: the Mac was the front page and the plain page was /classic
  async redirects() {
    return [
      { source: '/', has: [{ type: 'query', key: 'app' }], destination: '/mac', permanent: false },
      { source: '/classic', destination: '/', permanent: false },
      { source: '/classic/project/:title', destination: '/project/:title', permanent: false },
    ];
  },
  async headers() {
    return [
      {
        source: '/(.*)',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'X-Frame-Options', value: 'DENY' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
      },
    ];
  },
};

module.exports = nextConfig;
