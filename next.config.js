const withPWA = require('next-pwa')({
  dest: 'public',
  register: true,
  skipWaiting: true,
  // the default reloads the page when the internet comes back, which would kill a running upload
  reloadOnOnline: false,
  disable: process.env.NODE_ENV === 'development',
  // the admin-only barcode decoder (1MB wasm) must not be precached on every visitor's phone
  publicExcludes: ['!noprecache/**/*', '!zxing/**/*'],
  runtimeCaching: [
    // "View on your wall": table detector (wasm + model, ~8MB). Versioned URLs, so keep them
    // once downloaded: the second time the camera view finds tables instantly.
    {
      urlPattern: /^https:\/\/(cdn\.jsdelivr\.net\/npm\/@mediapipe\/tasks-vision@|storage\.googleapis\.com\/mediapipe-models\/)/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'wall-view-detector',
        expiration: { maxEntries: 8, maxAgeSeconds: 60 * 60 * 24 * 60 },
        cacheableResponse: { statuses: [200] },
      },
    },
    {
      urlPattern: /^https:\/\/res\.cloudinary\.com\/.*/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'cloudinary-images',
        expiration: {
          maxEntries: 100,
          maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
        },
      },
    },
    {
      urlPattern: /^https:\/\/images\.unsplash\.com\/.*/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'unsplash-images',
        expiration: {
          maxEntries: 50,
          maxAgeSeconds: 60 * 60 * 24 * 30,
        },
      },
    },
    {
      urlPattern: /\.(png|jpg|jpeg|webp|svg|gif|ico)$/i,
      handler: 'CacheFirst',
      options: {
        cacheName: 'static-images',
        expiration: {
          maxEntries: 100,
          maxAgeSeconds: 60 * 60 * 24 * 30,
        },
      },
    },
    // API calls are NOT cached — auth requires fresh network requests always
    {
      urlPattern: /\.(js|css|woff|woff2|ttf|eot)$/i,
      handler: 'StaleWhileRevalidate',
      options: {
        cacheName: 'static-resources',
        expiration: {
          maxEntries: 50,
          maxAgeSeconds: 60 * 60 * 24 * 7,
        },
      },
    },
  ],
});

/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  images: {
    domains: ['res.cloudinary.com', 'images.unsplash.com', 'localhost'],
    unoptimized: false,
  },
  async rewrites() {
    // On Vercel, vercel.json handles the /api rewrite to the production backend
    if (process.env.VERCEL) return [];
    const backendUrl = process.env.BACKEND_URL || 'http://localhost:8080/api';
    return [
      {
        source: '/api/:path*',
        destination: `${backendUrl}/:path*`,
      },
    ];
  },
};

module.exports = withPWA(nextConfig);
