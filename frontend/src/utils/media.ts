const API_BASE_URL = process.env.NEXT_PUBLIC_API_BASE_URL || 'http://localhost:5000/api';

/** Origin of the backend that serves locally stored `/uploads/*` media. */
export const MEDIA_ORIGIN = API_BASE_URL.replace(/\/api\/?$/, '').replace(/\/$/, '');

const OPTIMIZATION_DISABLED = process.env.NEXT_PUBLIC_DISABLE_IMAGE_OPTIMIZATION === 'true';

/** Widths accepted by the Next.js optimizer (subset of its default deviceSizes + imageSizes). */
export const IMAGE_WIDTHS = [128, 256, 384, 640, 828, 1080, 1200, 1920] as const;

/**
 * Must stay in sync with `images.remotePatterns` in next.config.mjs,
 * otherwise `/_next/image` rejects the request.
 */
const OPTIMIZABLE_REMOTES: Array<{ protocol: string; host: RegExp; port?: string }> = [
  { protocol: 'https:', host: /(^|\.)cloudfront\.net$/i },
  { protocol: 'https:', host: /(^|\.)amazonaws\.com$/i },
  { protocol: 'https:', host: /^(www\.)?labdhiherbs\.com$/i },
  { protocol: 'https:', host: /^images\.unsplash\.com$/i },
  { protocol: 'https:', host: /\.cloudinary\.com$/i },
  { protocol: 'http:', host: /^localhost$/i, port: '5000' },
  { protocol: 'http:', host: /^15\.207\.248\.254$/ },
];

const DIRECT_CDN_HOST = /(^|\.)(cloudfront\.net|amazonaws\.com)$/i;

/**
 * Turns a stored media path into a loadable URL. Backend-relative paths
 * (e.g. `/uploads/logo.png`) are served by the API server, not by Next.js.
 */
export function resolveMediaUrl(url?: string | null): string {
  if (!url) return '';
  if (/^(https?:|data:|blob:)/i.test(url) || url.startsWith('//')) return url;
  return `${MEDIA_ORIGIN}${url.startsWith('/') ? '' : '/'}${url}`;
}

export function canOptimizeImage(url?: string | null): boolean {
  if (!url || OPTIMIZATION_DISABLED) return false;
  if (/^(data:|blob:)/i.test(url)) return false;
  if (/\.(svg|gif)(\?|#|$)/i.test(url)) return false;
  if (url.startsWith('/') && !url.startsWith('//')) return true;

  try {
    const parsed = new URL(url);
    // S3 uploads are already resized to WebP at upload time; proxying them through EC2 only adds load.
    if (DIRECT_CDN_HOST.test(parsed.hostname) && /\.webp$/i.test(parsed.pathname)) return false;
    return OPTIMIZABLE_REMOTES.some(
      (remote) =>
        remote.protocol === parsed.protocol &&
        remote.host.test(parsed.hostname) &&
        (remote.port === undefined || remote.port === parsed.port)
    );
  } catch {
    return false;
  }
}

/** URL of a resized, AVIF/WebP-encoded copy served and cached by the Next.js image optimizer. */
export function optimizedImageUrl(url: string | null | undefined, width: number, quality = 75): string {
  if (!url) return '';
  if (!canOptimizeImage(url)) return url;
  const allowedWidth = IMAGE_WIDTHS.find((w) => w >= width) ?? IMAGE_WIDTHS[IMAGE_WIDTHS.length - 1];
  return `/_next/image?url=${encodeURIComponent(url)}&w=${allowedWidth}&q=${quality}`;
}

export function optimizedImageSrcSet(url: string, maxWidth: number, quality = 75): string {
  const widths = IMAGE_WIDTHS.filter((w) => w <= maxWidth);
  if (widths.length === 0) widths.push(IMAGE_WIDTHS[0]);
  return widths.map((w) => `${optimizedImageUrl(url, w, quality)} ${w}w`).join(', ');
}
