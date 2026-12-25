/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  compress: true, // Industry Standard: Gzip/Brotli compression for fast delivery

  experimental: {
    optimizePackageImports: ['lucide-react', 'framer-motion'],
  },

  images: {
    formats: ['image/avif', 'image/webp'],
    // Uploaded media filenames are unique per upload, so resized copies can be cached long
    minimumCacheTTL: 60 * 60 * 24 * 30,
    // Keep in sync with OPTIMIZABLE_REMOTES in src/utils/media.ts
    remotePatterns: [
      {
        protocol: 'http',
        hostname: 'localhost',
        port: '5000',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'labdhiherbs.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'www.labdhiherbs.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: 'images.unsplash.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '**.cloudinary.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '**.amazonaws.com',
        pathname: '/**',
      },
      {
        protocol: 'https',
        hostname: '**.cloudfront.net',
        pathname: '/**',
      },
      {
        protocol: 'http',
        hostname: '15.207.248.254',
        pathname: '/**',
      },
    ],
  },

  compiler: {
    // Strip non-error console statements in production bundles
    removeConsole:
      process.env.NODE_ENV === 'production'
        ? { exclude: ['error', 'warn'] }
        : false,
  },

  async headers() {
    // Files in /public keep fixed names, so allow a day of caching and background refresh for a week
    const publicAssetCache = [
      { key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800' },
    ];
    return [
      { source: '/videos/:path*', headers: publicAssetCache },
      { source: '/:file([^/]+\\.(?:png|jpg|jpeg|webp|ico))', headers: publicAssetCache },
    ];
  },

  async redirects() {
    return [
      // Legacy Old Site Redirects
      { source: '/index.php', destination: '/', permanent: true },
      { source: '/Terms_condition', destination: '/terms', permanent: true },
      { source: '/Privacy_Policy', destination: '/privacy', permanent: true },
      { source: '/Privacy_policy', destination: '/privacy', permanent: true },
      { source: '/Refund_Policy', destination: '/refund', permanent: true },
      { source: '/Refund_policy', destination: '/refund', permanent: true },
      { source: '/Shipping_policy', destination: '/shipping', permanent: true },
      { source: '/Shipping_Policy', destination: '/shipping', permanent: true },
      { source: '/About_us', destination: '/about', permanent: true },
      { source: '/Aboutus', destination: '/about', permanent: true },
      { source: '/about-us', destination: '/about', permanent: true },
      { source: '/faq_management', destination: '/faq', permanent: true },
      { source: '/success-stories', destination: '/stories', permanent: true },
      { source: '/trackorder', destination: '/track-order', permanent: true },
      { source: '/products/:id', destination: '/product/:id', permanent: true },
      { source: '/products', destination: '/shop', permanent: true },
      { source: '/site', destination: '/', permanent: true },
      { source: '/news', destination: '/blog', permanent: true },
    ];
  },

  webpack: (config, { dev }) => {
    if (dev) {
      // Use in-memory cache in development on Windows to prevent PackFileCache ENOENT / file locking errors
      config.cache = {
        type: 'memory',
      };
    }
    return config;
  },
};

export default nextConfig;
